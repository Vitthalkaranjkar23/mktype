import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  appendTargetWords,
  buildCompletedResult,
  createInitialState,
  extendWords,
  finishTest,
  generateTestText,
  handleBackspace,
  handleCharacterInput,
  handleDeleteWord,
  handleSpaceInput,
  tickTimer,
  type CompletedTestResult,
  type EngineState,
  type TestConfig,
} from "../engine";
import { playKeySound } from "../lib/audio";
import { isNewPersonalBest } from "../lib/stats";
import { useAuthStore } from "../stores/authStore";
import { useResultsStore } from "../stores/resultsStore";
import { useSettingsStore } from "../stores/settingsStore";
import { KeyboardHeatmap } from "../components/KeyboardHeatmap";
import { ModeBar } from "../components/ModeBar";
import { TypingArea } from "../components/TypingArea";

const ResultsView = lazy(() =>
  import("../components/ResultsView").then((m) => ({ default: m.ResultsView })),
);

interface TestPageProps {
  onTypingActivityChange?: (active: boolean) => void;
}

export function TestPage({ onTypingActivityChange }: TestPageProps) {
  const testConfig = useSettingsStore((s) => s.testConfig);
  const updateTestConfig = useSettingsStore((s) => s.updateTestConfig);
  const updateTestOptions = useSettingsStore((s) => s.updateTestOptions);
  const soundProfile = useSettingsStore((s) => s.soundProfile);
  const soundVolume = useSettingsStore((s) => s.soundVolume);
  const showKeyHeatmapBelow = useSettingsStore((s) => s.showKeyHeatmapBelow);
  const saveSettingsToServer = useAuthStore((s) => s.saveSettingsToServer);
  const saveResultToServer = useAuthStore((s) => s.saveResultToServer);
  const addResult = useResultsStore((s) => s.addResult);
  const results = useResultsStore((s) => s.results);

  const lastQuoteIdRef = useRef<string | undefined>(undefined);
  const initialWordsRef = useRef<{ words: string[]; quote: ReturnType<typeof generateTestText>["quote"] } | null>(null);
  const completedSavedRef = useRef(false);

  const createFreshState = useCallback(
    (config: TestConfig, reuseWords?: { words: string[]; quote: ReturnType<typeof generateTestText>["quote"] }) => {
      const generated = reuseWords ?? generateTestText(config, Math.random, lastQuoteIdRef.current);
      if (generated.quote) {
        lastQuoteIdRef.current = generated.quote.id;
      }
      initialWordsRef.current = generated;
      completedSavedRef.current = false;
      return createInitialState(config, generated.words, generated.quote);
    },
    [],
  );

  const [engineState, setEngineState] = useState<EngineState>(() => createFreshState(testConfig));
  const [completedResult, setCompletedResult] = useState<CompletedTestResult | null>(null);
  const [completedIsPb, setCompletedIsPb] = useState(false);
  const [nowMs, setNowMs] = useState(() => performance.now());

  // Regenerate when config changes from toolbar or command palette
  const configKey = useMemo(
    () =>
      JSON.stringify({
        mode: testConfig.mode,
        timeDuration: testConfig.timeDuration,
        wordCount: testConfig.wordCount,
        quoteLength: testConfig.quoteLength,
        customText: testConfig.customText,
        options: testConfig.options,
      }),
    [testConfig],
  );

  const prevConfigKeyRef = useRef(configKey);
  useEffect(() => {
    if (prevConfigKeyRef.current !== configKey) {
      prevConfigKeyRef.current = configKey;
      setCompletedResult(null);
      setCompletedIsPb(false);
      setEngineState(createFreshState(testConfig));
    }
  }, [configKey, createFreshState, testConfig]);

  // Smooth ticking loop while running
  useEffect(() => {
    if (engineState.status !== "running") return;
    const interval = window.setInterval(() => {
      const now = performance.now();
      setNowMs(now);
      setEngineState((prev) => tickTimer(prev, now));
    }, 100);
    return () => window.clearInterval(interval);
  }, [engineState.status]);

  // Notify shell when actively typing so navbar dims smoothly
  useEffect(() => {
    onTypingActivityChange?.(engineState.status === "running" && !completedResult);
    return () => {
      onTypingActivityChange?.(false);
    };
  }, [completedResult, engineState.status, onTypingActivityChange]);

  // Finalize and persist completed result once
  useEffect(() => {
    if (
      (engineState.status === "finished" || engineState.status === "failed") &&
      !completedSavedRef.current
    ) {
      completedSavedRef.current = true;
      const localId = `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const built = buildCompletedResult(engineState, localId);
      const isPb = isNewPersonalBest(built, results);
      setCompletedResult(built);
      setCompletedIsPb(isPb);
      addResult(built, isPb);
      if (!built.failed) {
        void saveResultToServer(built);
      }
    }
  }, [addResult, engineState, results, saveResultToServer]);

  const handleChar = useCallback(
    (char: string) => {
      const now = performance.now();
      setNowMs(now);
      setEngineState((prev) => {
        if (prev.status === "finished" || prev.status === "failed") return prev;
        const prevErrors = prev.errorKeystrokes;
        let next =
          char === " " ? handleSpaceInput(prev, now) : handleCharacterInput(prev, char, now);

        const hadError = next.errorKeystrokes > prevErrors;
        playKeySound(soundProfile, hadError, soundVolume);

        // Extend buffer in time mode if typist approaches the end
        if (
          next.config.mode === "time" &&
          next.targetWords.length - next.activeWordIndex < 25
        ) {
          next = appendTargetWords(
            next,
            extendWords(60, {
              punctuation: next.config.options.punctuation,
              numbers: next.config.options.numbers,
            }),
          );
        }

        return next;
      });
    },
    [soundProfile, soundVolume],
  );

  const handleBackspaceAction = useCallback(() => {
    const now = performance.now();
    setNowMs(now);
    setEngineState((prev) => handleBackspace(prev, now));
  }, []);

  const handleDeleteWordAction = useCallback(() => {
    const now = performance.now();
    setNowMs(now);
    setEngineState((prev) => handleDeleteWord(prev, now));
  }, []);

  const handleRestart = useCallback(() => {
    setCompletedResult(null);
    setCompletedIsPb(false);
    setNowMs(performance.now());
    setEngineState(createFreshState(testConfig));
  }, [createFreshState, testConfig]);

  const handleRetrySame = useCallback(() => {
    setCompletedResult(null);
    setCompletedIsPb(false);
    setNowMs(performance.now());
    setEngineState(createFreshState(testConfig, initialWordsRef.current ?? undefined));
  }, [createFreshState, testConfig]);

  const handleFinishZen = useCallback(() => {
    const now = performance.now();
    setNowMs(now);
    setEngineState((prev) => finishTest(prev, now));
  }, []);

  const handleConfigChange = useCallback(
    (partial: Partial<TestConfig>) => {
      updateTestConfig(partial);
      void saveSettingsToServer();
    },
    [saveSettingsToServer, updateTestConfig],
  );

  const handleOptionsChange = useCallback(
    (partial: Partial<TestConfig["options"]>) => {
      updateTestOptions(partial);
      void saveSettingsToServer();
    },
    [saveSettingsToServer, updateTestOptions],
  );

  const liveHeatmap = useMemo(() => {
    const map = new Map<string, { presses: number; errors: number; latencySum: number }>();
    for (const t of engineState.keyTimings) {
      const k = t.expected.toLowerCase();
      if (k.length !== 1) continue;
      const e = map.get(k) ?? { presses: 0, errors: 0, latencySum: 0 };
      e.presses += 1;
      if (!t.correct) e.errors += 1;
      if (t.deltaMs > 0 && t.deltaMs < 3000) e.latencySum += t.deltaMs;
      map.set(k, e);
    }
    return Array.from(map.entries()).map(([key, e]) => ({
      key,
      presses: e.presses,
      errors: e.errors,
      errorRate: Math.round((e.errors / e.presses) * 1000) / 10,
      avgLatencyMs: Math.round(e.latencySum / e.presses),
    }));
  }, [engineState.keyTimings]);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center gap-10 px-4 py-6 sm:px-6 sm:py-10">
      {!completedResult ? (
        <>
          <ModeBar
            config={testConfig}
            dimmed={engineState.status === "running"}
            onConfigChange={handleConfigChange}
            onOptionsChange={handleOptionsChange}
          />

          <div className="my-auto py-4 sm:py-8">
            <TypingArea
              state={engineState}
              nowMs={nowMs}
              onChar={handleChar}
              onBackspace={handleBackspaceAction}
              onDeleteWord={handleDeleteWordAction}
              onRestart={handleRestart}
              onFinishZen={handleFinishZen}
            />
          </div>

          {showKeyHeatmapBelow && (
            <div className="mx-auto w-full max-w-3xl rounded-2xl border border-border bg-surface/60 p-4">
              <KeyboardHeatmap data={liveHeatmap} compact />
            </div>
          )}
        </>
      ) : (
        <Suspense
          fallback={
            <div className="flex min-h-[300px] items-center justify-center text-sm text-sub">
              Preparing results...
            </div>
          }
        >
          <ResultsView
            result={completedResult}
            isPersonalBest={completedIsPb}
            onNextTest={handleRestart}
            onRetrySameText={
              testConfig.mode === "zen" ? undefined : handleRetrySame
            }
          />
        </Suspense>
      )}
    </div>
  );
}
