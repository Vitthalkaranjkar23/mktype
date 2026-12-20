import {
  aggregateKeyStats,
  calculateAccuracy,
  calculateConsistency,
  calculateRawWpm,
  calculateWpm,
  computeCharCounts,
} from "./metrics";
import type {
  CompletedTestResult,
  EngineState,
  Quote,
  RenderedChar,
  SamplePoint,
  TestConfig,
  TestMetrics,
} from "./types";

const MAX_EXTRA_CHARS = 15;

export function createInitialState(
  config: TestConfig,
  words: string[],
  quote: Quote | null = null,
): EngineState {
  const isZen = config.mode === "zen";
  return {
    config,
    status: "idle",
    failReason: null,
    targetWords: isZen ? [] : [...words],
    typedWords: [""],
    activeWordIndex: 0,
    startedAtMs: null,
    finishedAtMs: null,
    lastKeyAtMs: null,
    totalKeystrokes: 0,
    correctKeystrokes: 0,
    errorKeystrokes: 0,
    samples: [],
    lastSampleSecond: 0,
    errorsSinceLastSample: 0,
    keyTimings: [],
    quoteAuthor: quote?.author ?? null,
    quoteId: quote?.id ?? null,
    blockedOnLetter: false,
  };
}

function getEffectiveElapsedMs(state: EngineState, nowMs: number): number {
  if (state.startedAtMs === null) return 0;
  const endMs = state.finishedAtMs ?? nowMs;
  const raw = Math.max(0, endMs - state.startedAtMs);
  if (state.config.mode === "time") {
    return Math.min(raw, state.config.timeDuration * 1000);
  }
  return raw;
}

function recordSamplesUpTo(
  state: EngineState,
  elapsedMs: number,
  typedWords: string[],
  activeWordIndex: number,
  errorsDelta: number,
): { samples: SamplePoint[]; lastSampleSecond: number; errorsSinceLastSample: number } {
  const currentSec = Math.floor(elapsedMs / 1000);
  const maxSec = state.config.mode === "time" ? state.config.timeDuration : currentSec;
  const targetSec = Math.min(currentSec, maxSec);

  if (targetSec <= state.lastSampleSecond) {
    return {
      samples: state.samples,
      lastSampleSecond: state.lastSampleSecond,
      errorsSinceLastSample: state.errorsSinceLastSample + errorsDelta,
    };
  }

  const counts = computeCharCounts(state.targetWords, typedWords, activeWordIndex, {
    isZen: state.config.mode === "zen",
  });
  const totalErrors = state.errorsSinceLastSample + errorsDelta;
  const samples = [...state.samples];

  for (let sec = state.lastSampleSecond + 1; sec <= targetSec; sec++) {
    const sampleElapsedMs = sec * 1000;
    samples.push({
      second: sec,
      wpm: calculateWpm(counts.correct, sampleElapsedMs),
      rawWpm: calculateRawWpm(counts.totalTyped, sampleElapsedMs),
      errors: sec === targetSec ? totalErrors : 0,
    });
  }

  return {
    samples,
    lastSampleSecond: targetSec,
    errorsSinceLastSample: 0,
  };
}

function ensureStarted(state: EngineState, nowMs: number): EngineState {
  if (state.status !== "idle") return state;
  return {
    ...state,
    status: "running",
    startedAtMs: nowMs,
    lastKeyAtMs: nowMs,
  };
}

function buildFinalSamples(
  state: EngineState,
  elapsedMs: number,
  typedWords: string[],
  activeWordIndex: number,
  errorsDelta: number,
): SamplePoint[] {
  const counts = computeCharCounts(state.targetWords, typedWords, activeWordIndex, {
    includeActiveMissed: true,
    isZen: state.config.mode === "zen",
  });
  const finalSec =
    state.config.mode === "time"
      ? state.config.timeDuration
      : Math.max(1, Math.ceil(elapsedMs / 1000));

  const updated = recordSamplesUpTo(state, elapsedMs, typedWords, activeWordIndex, errorsDelta);
  const samples = [...updated.samples];

  if (samples.length === 0 || samples[samples.length - 1].second < finalSec) {
    samples.push({
      second: finalSec,
      wpm: calculateWpm(counts.correct, elapsedMs),
      rawWpm: calculateRawWpm(counts.totalTyped, elapsedMs),
      errors: updated.errorsSinceLastSample,
    });
  } else if (updated.errorsSinceLastSample > 0) {
    const last = samples[samples.length - 1];
    samples[samples.length - 1] = {
      ...last,
      errors: last.errors + updated.errorsSinceLastSample,
    };
  }

  return samples;
}

export function handleCharacterInput(
  inputState: EngineState,
  rawChar: string,
  nowMs: number,
): EngineState {
  if (inputState.status === "finished" || inputState.status === "failed") {
    return inputState;
  }
  if (!rawChar || rawChar.length !== 1) {
    return inputState;
  }
  if (rawChar === " ") {
    return handleSpaceInput(inputState, nowMs);
  }

  // Time expiration check before processing input
  if (
    inputState.status === "running" &&
    inputState.config.mode === "time" &&
    inputState.startedAtMs !== null &&
    nowMs - inputState.startedAtMs >= inputState.config.timeDuration * 1000
  ) {
    return finishTest(inputState, nowMs);
  }

  const state = ensureStarted(inputState, nowMs);
  const isZen = state.config.mode === "zen";
  const wordIdx = state.activeWordIndex;
  const target = isZen ? "" : (state.targetWords[wordIdx] ?? "");
  const currentTyped = state.typedWords[wordIdx] ?? "";
  const charPos = currentTyped.length;
  const expectedChar = isZen ? rawChar : (target[charPos] ?? "");
  const deltaMs = state.lastKeyAtMs !== null ? Math.max(0, nowMs - state.lastKeyAtMs) : 0;

  // Extra char limit
  if (!isZen && charPos >= target.length + MAX_EXTRA_CHARS) {
    return state;
  }

  const isExtra = !isZen && charPos >= target.length;
  const isCorrect = isZen ? true : !isExtra && rawChar === expectedChar;

  const totalKeystrokes = state.totalKeystrokes + 1;
  const correctKeystrokes = state.correctKeystrokes + (isCorrect ? 1 : 0);
  const errorKeystrokes = state.errorKeystrokes + (isCorrect ? 0 : 1);
  const keyTimings = isZen
    ? state.keyTimings
    : [...state.keyTimings, { expected: expectedChar || rawChar, typed: rawChar, correct: isCorrect, deltaMs }];

  // Master difficulty: any incorrect keystroke ends test immediately
  if (!isZen && !isCorrect && state.config.options.difficulty === "master") {
    const typedWords = [...state.typedWords];
    typedWords[wordIdx] = currentTyped + rawChar;
    const elapsedMs = Math.max(1, nowMs - (state.startedAtMs ?? nowMs));
    const samples = buildFinalSamples(state, elapsedMs, typedWords, wordIdx, 1);
    return {
      ...state,
      status: "failed",
      failReason: "Master mode: test ended on first error",
      typedWords,
      finishedAtMs: nowMs,
      lastKeyAtMs: nowMs,
      totalKeystrokes,
      correctKeystrokes,
      errorKeystrokes,
      keyTimings,
      samples,
      lastSampleSecond: samples[samples.length - 1]?.second ?? state.lastSampleSecond,
      errorsSinceLastSample: 0,
    };
  }

  // Stop-on-error (letter): block advancing on wrong char (do not append)
  if (!isZen && !isCorrect && state.config.options.stopOnError === "letter") {
    const elapsedMs = Math.max(0, nowMs - (state.startedAtMs ?? nowMs));
    const sampleUpdate = recordSamplesUpTo(state, elapsedMs, state.typedWords, wordIdx, 1);
    return {
      ...state,
      lastKeyAtMs: nowMs,
      totalKeystrokes,
      correctKeystrokes,
      errorKeystrokes,
      keyTimings,
      blockedOnLetter: true,
      ...sampleUpdate,
    };
  }

  const typedWords = [...state.typedWords];
  typedWords[wordIdx] = currentTyped + rawChar;

  const elapsedMs = Math.max(0, nowMs - (state.startedAtMs ?? nowMs));
  const errorsDelta = isCorrect ? 0 : 1;

  // Check completion for finite word-list modes (words, quote, custom)
  const isLastWord = !isZen && state.config.mode !== "time" && wordIdx === state.targetWords.length - 1;
  const completedLastWordCorrectly =
    isLastWord && typedWords[wordIdx] === target && isCorrect;

  if (completedLastWordCorrectly) {
    const samples = buildFinalSamples(state, elapsedMs, typedWords, wordIdx, errorsDelta);
    return {
      ...state,
      status: "finished",
      typedWords,
      finishedAtMs: nowMs,
      lastKeyAtMs: nowMs,
      totalKeystrokes,
      correctKeystrokes,
      errorKeystrokes,
      keyTimings,
      blockedOnLetter: false,
      samples,
      lastSampleSecond: samples[samples.length - 1]?.second ?? state.lastSampleSecond,
      errorsSinceLastSample: 0,
    };
  }

  const sampleUpdate = recordSamplesUpTo(state, elapsedMs, typedWords, wordIdx, errorsDelta);
  return {
    ...state,
    typedWords,
    lastKeyAtMs: nowMs,
    totalKeystrokes,
    correctKeystrokes,
    errorKeystrokes,
    keyTimings,
    blockedOnLetter: false,
    ...sampleUpdate,
  };
}

export function handleSpaceInput(inputState: EngineState, nowMs: number): EngineState {
  if (inputState.status === "finished" || inputState.status === "failed") {
    return inputState;
  }

  const isZen = inputState.config.mode === "zen";
  const wordIdx = inputState.activeWordIndex;
  const currentTyped = inputState.typedWords[wordIdx] ?? "";

  // Ignore leading space on an empty word
  if (currentTyped.length === 0) {
    return inputState;
  }

  const state = ensureStarted(inputState, nowMs);
  const deltaMs = state.lastKeyAtMs !== null ? Math.max(0, nowMs - state.lastKeyAtMs) : 0;

  if (isZen) {
    const typedWords = [...state.typedWords, ""];
    const nextIdx = wordIdx + 1;
    const elapsedMs = Math.max(0, nowMs - (state.startedAtMs ?? nowMs));
    const sampleUpdate = recordSamplesUpTo(state, elapsedMs, typedWords, nextIdx, 0);
    return {
      ...state,
      typedWords,
      activeWordIndex: nextIdx,
      lastKeyAtMs: nowMs,
      totalKeystrokes: state.totalKeystrokes + 1,
      correctKeystrokes: state.correctKeystrokes + 1,
      ...sampleUpdate,
    };
  }

  const target = state.targetWords[wordIdx] ?? "";
  const wordIsExact = currentTyped === target;

  // Stop-on-error (word or letter): cannot advance past incorrect/incomplete word
  if (
    !wordIsExact &&
    (state.config.options.stopOnError === "word" || state.config.options.stopOnError === "letter")
  ) {
    return {
      ...state,
      totalKeystrokes: state.totalKeystrokes + 1,
      errorKeystrokes: state.errorKeystrokes + 1,
      lastKeyAtMs: nowMs,
    };
  }

  // Expert difficulty: advancing past a word with any error fails the test
  if (!wordIsExact && state.config.options.difficulty === "expert") {
    const elapsedMs = Math.max(1, nowMs - (state.startedAtMs ?? nowMs));
    const samples = buildFinalSamples(state, elapsedMs, state.typedWords, wordIdx, 1);
    return {
      ...state,
      status: "failed",
      failReason: "Expert mode: submitted word contained an error",
      finishedAtMs: nowMs,
      lastKeyAtMs: nowMs,
      totalKeystrokes: state.totalKeystrokes + 1,
      errorKeystrokes: state.errorKeystrokes + 1,
      samples,
      lastSampleSecond: samples[samples.length - 1]?.second ?? state.lastSampleSecond,
      errorsSinceLastSample: 0,
    };
  }

  const totalKeystrokes = state.totalKeystrokes + 1;
  const correctKeystrokes = state.correctKeystrokes + (wordIsExact ? 1 : 0);
  const errorKeystrokes = state.errorKeystrokes + (wordIsExact ? 0 : 1);
  const errorsDelta = wordIsExact ? 0 : 1;
  const keyTimings = [
    ...state.keyTimings,
    { expected: " ", typed: " ", correct: wordIsExact, deltaMs },
  ];

  // Finishing last word via space in finite modes
  if (state.config.mode !== "time" && wordIdx >= state.targetWords.length - 1) {
    const elapsedMs = Math.max(1, nowMs - (state.startedAtMs ?? nowMs));
    const samples = buildFinalSamples(state, elapsedMs, state.typedWords, wordIdx + 1, errorsDelta);
    return {
      ...state,
      status: "finished",
      activeWordIndex: wordIdx + 1,
      finishedAtMs: nowMs,
      lastKeyAtMs: nowMs,
      totalKeystrokes,
      correctKeystrokes,
      errorKeystrokes,
      keyTimings,
      blockedOnLetter: false,
      samples,
      lastSampleSecond: samples[samples.length - 1]?.second ?? state.lastSampleSecond,
      errorsSinceLastSample: 0,
    };
  }

  const nextIdx = wordIdx + 1;
  const typedWords = [...state.typedWords];
  while (typedWords.length <= nextIdx) {
    typedWords.push("");
  }

  const elapsedMs = Math.max(0, nowMs - (state.startedAtMs ?? nowMs));
  const sampleUpdate = recordSamplesUpTo(state, elapsedMs, typedWords, nextIdx, errorsDelta);

  return {
    ...state,
    typedWords,
    activeWordIndex: nextIdx,
    lastKeyAtMs: nowMs,
    totalKeystrokes,
    correctKeystrokes,
    errorKeystrokes,
    keyTimings,
    blockedOnLetter: false,
    ...sampleUpdate,
  };
}

export function handleBackspace(state: EngineState, nowMs: number): EngineState {
  if (state.status === "finished" || state.status === "failed") return state;
  if (!state.config.options.backspace) return state;

  const wordIdx = state.activeWordIndex;
  const currentTyped = state.typedWords[wordIdx] ?? "";

  if (currentTyped.length > 0) {
    const typedWords = [...state.typedWords];
    typedWords[wordIdx] = currentTyped.slice(0, -1);
    return {
      ...state,
      typedWords,
      lastKeyAtMs: state.status === "running" ? nowMs : state.lastKeyAtMs,
      blockedOnLetter: false,
    };
  }

  // At beginning of current word: jump back to previous word if allowed
  if (wordIdx > 0) {
    const prevIdx = wordIdx - 1;
    const prevTarget = state.targetWords[prevIdx] ?? "";
    const prevTyped = state.typedWords[prevIdx] ?? "";
    const isZen = state.config.mode === "zen";
    const canReturn = isZen || state.config.options.freedomMode || prevTyped !== prevTarget;
    if (canReturn) {
      return {
        ...state,
        activeWordIndex: prevIdx,
        lastKeyAtMs: state.status === "running" ? nowMs : state.lastKeyAtMs,
        blockedOnLetter: false,
      };
    }
  }

  return { ...state, blockedOnLetter: false };
}

export function handleDeleteWord(state: EngineState, nowMs: number): EngineState {
  if (state.status === "finished" || state.status === "failed") return state;
  if (!state.config.options.backspace) return state;

  const wordIdx = state.activeWordIndex;
  const currentTyped = state.typedWords[wordIdx] ?? "";

  if (currentTyped.length > 0) {
    const typedWords = [...state.typedWords];
    typedWords[wordIdx] = "";
    return {
      ...state,
      typedWords,
      lastKeyAtMs: state.status === "running" ? nowMs : state.lastKeyAtMs,
      blockedOnLetter: false,
    };
  }

  // If current word is empty, jump back to previous word and clear it (if allowed)
  if (wordIdx > 0) {
    const prevIdx = wordIdx - 1;
    const prevTarget = state.targetWords[prevIdx] ?? "";
    const prevTyped = state.typedWords[prevIdx] ?? "";
    const isZen = state.config.mode === "zen";
    const canReturn = isZen || state.config.options.freedomMode || prevTyped !== prevTarget;
    if (canReturn) {
      const typedWords = [...state.typedWords];
      typedWords[prevIdx] = "";
      return {
        ...state,
        typedWords,
        activeWordIndex: prevIdx,
        lastKeyAtMs: state.status === "running" ? nowMs : state.lastKeyAtMs,
        blockedOnLetter: false,
      };
    }
  }

  return { ...state, blockedOnLetter: false };
}

export function tickTimer(state: EngineState, nowMs: number): EngineState {
  if (state.status !== "running" || state.startedAtMs === null) {
    return state;
  }

  const elapsedMs = nowMs - state.startedAtMs;

  if (state.config.mode === "time" && elapsedMs >= state.config.timeDuration * 1000) {
    return finishTest(state, state.startedAtMs + state.config.timeDuration * 1000);
  }

  const sampleUpdate = recordSamplesUpTo(state, elapsedMs, state.typedWords, state.activeWordIndex, 0);
  if (
    sampleUpdate.lastSampleSecond === state.lastSampleSecond &&
    sampleUpdate.samples === state.samples
  ) {
    return state;
  }

  return {
    ...state,
    ...sampleUpdate,
  };
}

export function finishTest(state: EngineState, nowMs: number): EngineState {
  if (state.status === "finished" || state.status === "failed") {
    return state;
  }
  if (state.status === "idle") {
    return state;
  }

  const endMs =
    state.config.mode === "time" && state.startedAtMs !== null
      ? Math.min(nowMs, state.startedAtMs + state.config.timeDuration * 1000)
      : nowMs;
  const elapsedMs = Math.max(1, endMs - (state.startedAtMs ?? endMs));
  const samples = buildFinalSamples(state, elapsedMs, state.typedWords, state.activeWordIndex, 0);

  return {
    ...state,
    status: "finished",
    finishedAtMs: endMs,
    samples,
    lastSampleSecond: samples[samples.length - 1]?.second ?? state.lastSampleSecond,
    errorsSinceLastSample: 0,
  };
}

export function appendTargetWords(state: EngineState, moreWords: string[]): EngineState {
  if (moreWords.length === 0) return state;
  return {
    ...state,
    targetWords: [...state.targetWords, ...moreWords],
  };
}

export function getLiveMetrics(state: EngineState, nowMs: number): TestMetrics {
  const elapsedMs = getEffectiveElapsedMs(state, nowMs);
  const isFinished = state.status === "finished" || state.status === "failed";
  const chars = computeCharCounts(state.targetWords, state.typedWords, state.activeWordIndex, {
    includeActiveMissed: isFinished,
    isZen: state.config.mode === "zen",
  });

  const wpm = calculateWpm(chars.correct, elapsedMs);
  const rawWpm = calculateRawWpm(chars.totalTyped, elapsedMs);
  const accuracy =
    state.config.mode === "zen"
      ? 100
      : calculateAccuracy(state.correctKeystrokes, state.totalKeystrokes);
  const consistency = calculateConsistency(state.samples);

  return {
    wpm,
    rawWpm,
    accuracy,
    consistency,
    chars,
    elapsedMs,
    elapsedSeconds: elapsedMs / 1000,
  };
}

export function getWordCharStates(
  target: string,
  typed: string,
  options: { isCompleted: boolean; blindMode: boolean },
): RenderedChar[] {
  const out: RenderedChar[] = [];
  const maxLen = Math.max(target.length, typed.length);

  for (let i = 0; i < maxLen; i++) {
    if (i < target.length) {
      if (i < typed.length) {
        const matches = typed[i] === target[i];
        out.push({
          char: target[i],
          state: matches || options.blindMode ? "correct" : "incorrect",
        });
      } else {
        out.push({
          char: target[i],
          state: options.isCompleted && !options.blindMode ? "missed" : "pending",
        });
      }
    } else {
      out.push({
        char: typed[i],
        state: options.blindMode ? "pending" : "extra",
      });
    }
  }

  return out;
}

export function getTestDurationValue(config: TestConfig, elapsedSeconds: number): number {
  switch (config.mode) {
    case "time":
      return config.timeDuration;
    case "words":
      return config.wordCount;
    case "quote":
      return config.quoteLength === "short" ? 1 : config.quoteLength === "medium" ? 2 : 3;
    case "zen":
    case "custom":
    default:
      return Math.max(1, Math.round(elapsedSeconds));
  }
}

export function buildCompletedResult(state: EngineState, id: string): CompletedTestResult {
  const endMs = state.finishedAtMs ?? Date.now();
  const metrics = getLiveMetrics(state, endMs);

  return {
    id,
    mode: state.config.mode,
    duration: getTestDurationValue(state.config, metrics.elapsedSeconds),
    wpm: metrics.wpm,
    rawWpm: metrics.rawWpm,
    accuracy: metrics.accuracy,
    consistency: metrics.consistency,
    charsCorrect: metrics.chars.correct,
    charsIncorrect: metrics.chars.incorrect,
    charsExtra: metrics.chars.extra,
    charsMissed: metrics.chars.missed,
    punctuation: state.config.options.punctuation,
    numbers: state.config.options.numbers,
    difficulty: state.config.options.difficulty,
    samples: state.samples,
    keyTimings: aggregateKeyStats(state.keyTimings),
    createdAt: new Date(endMs).toISOString(),
    quoteAuthor: state.quoteAuthor ?? undefined,
    failed: state.status === "failed",
    failReason: state.failReason ?? undefined,
  };
}
