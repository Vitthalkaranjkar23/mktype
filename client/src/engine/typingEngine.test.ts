import { describe, expect, it } from "vitest";
import {
  aggregateKeyStats,
  buildCompletedResult,
  calculateAccuracy,
  calculateConsistency,
  calculateRawWpm,
  calculateWpm,
  createInitialState,
  DEFAULT_TEST_CONFIG,
  finishTest,
  getLiveMetrics,
  getWordCharStates,
  handleBackspace,
  handleCharacterInput,
  handleDeleteWord,
  handleSpaceInput,
  tickTimer,
} from "./index";
import type { TestConfig } from "./types";

function typeText(
  initial: ReturnType<typeof createInitialState>,
  text: string,
  startMs = 1000,
  stepMs = 100,
) {
  let state = initial;
  let now = startMs;
  for (const ch of text) {
    state = handleCharacterInput(state, ch, now);
    now += stepMs;
  }
  return { state, now };
}

function makeConfig(overrides: Partial<TestConfig> = {}): TestConfig {
  return {
    ...DEFAULT_TEST_CONFIG,
    ...overrides,
    options: {
      ...DEFAULT_TEST_CONFIG.options,
      ...(overrides.options ?? {}),
    },
  };
}

describe("metrics", () => {
  it("calculates WPM and raw WPM accurately", () => {
    // 50 correct chars in 10 seconds = 10 words in 1/6 min = 60 WPM
    expect(calculateWpm(50, 10_000)).toBe(60);
    expect(calculateRawWpm(60, 10_000)).toBe(72);
    expect(calculateWpm(0, 10_000)).toBe(0);
    expect(calculateWpm(50, 0)).toBe(0);
  });

  it("calculates accuracy with 1 decimal precision", () => {
    expect(calculateAccuracy(0, 0)).toBe(100);
    expect(calculateAccuracy(19, 20)).toBe(95);
    expect(calculateAccuracy(29, 30)).toBe(96.7);
    expect(calculateAccuracy(100, 100)).toBe(100);
  });

  it("calculates consistency from per-second samples", () => {
    expect(calculateConsistency([])).toBe(100);
    expect(calculateConsistency([{ second: 1, wpm: 60, rawWpm: 60, errors: 0 }])).toBe(100);

    const flat = [
      { second: 1, wpm: 60, rawWpm: 60, errors: 0 },
      { second: 2, wpm: 60, rawWpm: 60, errors: 0 },
      { second: 3, wpm: 60, rawWpm: 60, errors: 0 },
    ];
    expect(calculateConsistency(flat)).toBe(100);

    const spiky = [
      { second: 1, wpm: 20, rawWpm: 20, errors: 0 },
      { second: 2, wpm: 100, rawWpm: 100, errors: 0 },
      { second: 3, wpm: 20, rawWpm: 20, errors: 0 },
    ];
    expect(calculateConsistency(spiky)).toBeLessThan(60);
  });

  it("aggregates key timings for heatmap", () => {
    const stats = aggregateKeyStats([
      { expected: "a", typed: "a", correct: true, deltaMs: 120 },
      { expected: "a", typed: "s", correct: false, deltaMs: 240 },
      { expected: "b", typed: "b", correct: true, deltaMs: 90 },
    ]);
    const aStat = stats.find((s) => s.key === "a");
    expect(aStat).toEqual({
      key: "a",
      presses: 2,
      errors: 1,
      errorRate: 50,
      avgLatencyMs: 180,
    });
  });
});

describe("typingEngine", () => {
  it("tracks correct, incorrect, extra, and missed chars", () => {
    const config = makeConfig({ mode: "words", wordCount: 10 });
    let state = createInitialState(config, ["hello", "world"]);
    // Type "hxlloXX" (1 incorrect, 2 extra) then space, then "wo" (3 missed)
    ({ state } = typeText(state, "hxlloXX ", 1000, 100));
    ({ state } = typeText(state, "wo", 2000, 100));
    state = finishTest(state, 3000);

    const metrics = getLiveMetrics(state, 3000);
    expect(metrics.chars.correct).toBe(6); // h, l, l, o + w, o
    expect(metrics.chars.incorrect).toBe(1); // x
    expect(metrics.chars.extra).toBe(2); // X, X
    expect(metrics.chars.missed).toBe(3); // r, l, d
  });

  it("finishes words mode when the last character of last word is typed correctly", () => {
    const config = makeConfig({ mode: "words", wordCount: 10 });
    const initial = createInitialState(config, ["fast", "flow"]);
    const { state } = typeText(initial, "fast flow", 0, 200);
    expect(state.status).toBe("finished");
    const result = buildCompletedResult(state, "res-1");
    expect(result.accuracy).toBe(100);
    expect(result.charsCorrect).toBe(9); // 4 + 1 space + 4
    expect(result.samples.length).toBeGreaterThanOrEqual(1);
  });

  it("completes time mode when timer reaches configured duration", () => {
    const config = makeConfig({ mode: "time", timeDuration: 15 });
    let state = createInitialState(config, ["one", "two", "three", "four"]);
    state = handleCharacterInput(state, "o", 1000);
    state = tickTimer(state, 5000);
    expect(state.status).toBe("running");
    expect(state.samples.length).toBe(4);

    state = tickTimer(state, 16_500);
    expect(state.status).toBe("finished");
    expect(state.finishedAtMs).toBe(16_000);
    expect(state.samples[state.samples.length - 1].second).toBe(15);
  });

  it("respects backspace off setting", () => {
    const config = makeConfig({ mode: "words", wordCount: 10, options: { ...DEFAULT_TEST_CONFIG.options, backspace: false } });
    let state = createInitialState(config, ["cat", "dog"]);
    state = handleCharacterInput(state, "c", 100);
    state = handleCharacterInput(state, "x", 200);
    state = handleBackspace(state, 300);
    expect(state.typedWords[0]).toBe("cx");
    state = handleDeleteWord(state, 400);
    expect(state.typedWords[0]).toBe("cx");
  });

  it("supports ctrl+backspace word delete and jumping back into error words", () => {
    const config = makeConfig({ mode: "words", wordCount: 10 });
    let state = createInitialState(config, ["one", "two", "three"]);
    ({ state } = typeText(state, "onx ", 100, 100));
    expect(state.activeWordIndex).toBe(1);
    // Delete empty current word jumps back into incorrect previous word and clears it
    state = handleDeleteWord(state, 600);
    expect(state.activeWordIndex).toBe(0);
    expect(state.typedWords[0]).toBe("");
  });

  it("blocks jumping back into a correct previous word unless freedomMode is on", () => {
    const normal = createInitialState(makeConfig({ mode: "words", wordCount: 10 }), ["one", "two"]);
    let s1 = typeText(normal, "one ", 0, 50).state;
    s1 = handleBackspace(s1, 500);
    expect(s1.activeWordIndex).toBe(1);

    const freedom = createInitialState(
      makeConfig({ mode: "words", wordCount: 10, options: { ...DEFAULT_TEST_CONFIG.options, freedomMode: true } }),
      ["one", "two"],
    );
    let s2 = typeText(freedom, "one ", 0, 50).state;
    s2 = handleBackspace(s2, 500);
    expect(s2.activeWordIndex).toBe(0);
  });

  it("enforces stop-on-error letter mode", () => {
    const config = makeConfig({
      mode: "words",
      wordCount: 10,
      options: { ...DEFAULT_TEST_CONFIG.options, stopOnError: "letter" },
    });
    let state = createInitialState(config, ["cat", "dog"]);
    state = handleCharacterInput(state, "c", 100);
    state = handleCharacterInput(state, "z", 200);
    expect(state.typedWords[0]).toBe("c");
    expect(state.blockedOnLetter).toBe(true);
    expect(state.errorKeystrokes).toBe(1);
    state = handleCharacterInput(state, "a", 300);
    expect(state.typedWords[0]).toBe("ca");
    expect(state.blockedOnLetter).toBe(false);
  });

  it("enforces stop-on-error word mode", () => {
    const config = makeConfig({
      mode: "words",
      wordCount: 10,
      options: { ...DEFAULT_TEST_CONFIG.options, stopOnError: "word" },
    });
    let state = createInitialState(config, ["cat", "dog"]);
    ({ state } = typeText(state, "cx", 100, 100));
    state = handleSpaceInput(state, 400);
    expect(state.activeWordIndex).toBe(0);
    state = handleBackspace(state, 500);
    ({ state } = typeText(state, "at ", 600, 100));
    expect(state.activeWordIndex).toBe(1);
  });

  it("fails immediately in expert and master difficulty modes", () => {
    const expert = createInitialState(
      makeConfig({ mode: "words", wordCount: 10, options: { ...DEFAULT_TEST_CONFIG.options, difficulty: "expert" } }),
      ["cat", "dog"],
    );
    let sExpert = typeText(expert, "cx", 100, 100).state;
    expect(sExpert.status).toBe("running");
    sExpert = handleSpaceInput(sExpert, 400);
    expect(sExpert.status).toBe("failed");

    const master = createInitialState(
      makeConfig({ mode: "words", wordCount: 10, options: { ...DEFAULT_TEST_CONFIG.options, difficulty: "master" } }),
      ["cat", "dog"],
    );
    let sMaster = handleCharacterInput(master, "c", 100);
    sMaster = handleCharacterInput(sMaster, "z", 200);
    expect(sMaster.status).toBe("failed");
  });

  it("handles zen mode freely until manually finished", () => {
    const config = makeConfig({ mode: "zen" });
    let state = createInitialState(config, []);
    ({ state } = typeText(state, "quiet thoughts flow", 1000, 100));
    expect(state.status).toBe("running");
    expect(state.typedWords).toEqual(["quiet", "thoughts", "flow"]);
    state = finishTest(state, 4000);
    expect(state.status).toBe("finished");
    const metrics = getLiveMetrics(state, 4000);
    expect(metrics.accuracy).toBe(100);
    expect(metrics.chars.correct).toBe("quiet thoughts flow".length);
  });

  it("renders char states respecting blindMode", () => {
    const normal = getWordCharStates("cat", "cx", { isCompleted: true, blindMode: false });
    expect(normal.map((c) => c.state)).toEqual(["correct", "incorrect", "missed"]);

    const blind = getWordCharStates("cat", "cx", { isCompleted: true, blindMode: true });
    expect(blind.map((c) => c.state)).toEqual(["correct", "correct", "pending"]);
  });
});
