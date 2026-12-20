import type { CharCounts, KeyAggregate, KeyTiming, SamplePoint } from "./types";

/**
 * Standard WPM formula: (correct characters / 5) / minutes elapsed.
 */
export function calculateWpm(correctChars: number, elapsedMs: number): number {
  if (elapsedMs <= 0 || correctChars <= 0) return 0;
  const minutes = elapsedMs / 60000;
  return Math.max(0, Math.round(correctChars / 5 / minutes));
}

/**
 * Raw WPM includes all typed characters regardless of correctness.
 */
export function calculateRawWpm(totalTypedChars: number, elapsedMs: number): number {
  if (elapsedMs <= 0 || totalTypedChars <= 0) return 0;
  const minutes = elapsedMs / 60000;
  return Math.max(0, Math.round(totalTypedChars / 5 / minutes));
}

/**
 * Keystroke-level accuracy as percentage (0 - 100, 1 decimal).
 */
export function calculateAccuracy(correctKeystrokes: number, totalKeystrokes: number): number {
  if (totalKeystrokes <= 0) return 100;
  const clampedCorrect = Math.max(0, Math.min(correctKeystrokes, totalKeystrokes));
  return Math.round((clampedCorrect / totalKeystrokes) * 1000) / 10;
}

/**
 * Consistency score (0 - 100) derived from coefficient of variation of per-second raw WPM.
 * Higher means steadier typing speed.
 */
export function calculateConsistency(samples: readonly SamplePoint[]): number {
  const values = samples.map((s) => s.rawWpm).filter((v) => Number.isFinite(v) && v >= 0);
  if (values.length < 2) return 100;

  const mean = values.reduce((acc, v) => acc + v, 0) / values.length;
  if (mean <= 0) return 0;

  const variance = values.reduce((acc, v) => acc + (v - mean) ** 2, 0) / values.length;
  const stdDev = Math.sqrt(variance);
  const cv = stdDev / mean;
  const score = (1 - Math.min(cv, 1)) * 100;
  return Math.max(0, Math.min(100, Math.round(score * 10) / 10));
}

/**
 * Computes character classification counts across target and typed words.
 * Trailing spaces between completed words count toward correct chars when the word itself is correct.
 */
export function computeCharCounts(
  targetWords: readonly string[],
  typedWords: readonly string[],
  activeWordIndex: number,
  options: { includeActiveMissed?: boolean; isZen?: boolean } = {},
): CharCounts {
  let correct = 0;
  let incorrect = 0;
  let extra = 0;
  let missed = 0;
  let totalTyped = 0;

  if (options.isZen) {
    for (let w = 0; w <= activeWordIndex; w++) {
      const typed = typedWords[w] ?? "";
      correct += typed.length;
      totalTyped += typed.length;
      if (w < activeWordIndex) {
        correct += 1;
        totalTyped += 1;
      }
    }
    return { correct, incorrect, extra, missed, totalTyped };
  }

  const lastIndex = Math.min(activeWordIndex, targetWords.length - 1);

  for (let w = 0; w <= lastIndex; w++) {
    const target = targetWords[w] ?? "";
    const typed = typedWords[w] ?? "";
    const isCompleted = w < activeWordIndex;

    totalTyped += typed.length;

    const minLen = Math.min(target.length, typed.length);
    for (let i = 0; i < minLen; i++) {
      if (typed[i] === target[i]) {
        correct++;
      } else {
        incorrect++;
      }
    }

    if (typed.length > target.length) {
      extra += typed.length - target.length;
    } else if (typed.length < target.length) {
      if (isCompleted || options.includeActiveMissed) {
        missed += target.length - typed.length;
      }
    }

    // Count separating space between words
    if (isCompleted) {
      totalTyped += 1;
      if (typed === target) {
        correct += 1;
      }
    }
  }

  return { correct, incorrect, extra, missed, totalTyped };
}

/**
 * Aggregates raw keystroke timings into per-key accuracy and latency metrics for the heatmap.
 */
export function aggregateKeyStats(timings: readonly KeyTiming[]): KeyAggregate[] {
  const map = new Map<
    string,
    { presses: number; errors: number; latencySum: number; latencyCount: number }
  >();

  for (const t of timings) {
    const rawKey = t.expected.toLowerCase();
    if (!rawKey || rawKey.length !== 1) continue;

    let entry = map.get(rawKey);
    if (!entry) {
      entry = { presses: 0, errors: 0, latencySum: 0, latencyCount: 0 };
      map.set(rawKey, entry);
    }

    entry.presses += 1;
    if (!t.correct) {
      entry.errors += 1;
    }
    if (t.deltaMs > 0 && t.deltaMs < 3000) {
      entry.latencySum += t.deltaMs;
      entry.latencyCount += 1;
    }
  }

  return Array.from(map.entries())
    .map(([key, entry]) => ({
      key,
      presses: entry.presses,
      errors: entry.errors,
      errorRate: entry.presses > 0 ? Math.round((entry.errors / entry.presses) * 1000) / 10 : 0,
      avgLatencyMs:
        entry.latencyCount > 0 ? Math.round(entry.latencySum / entry.latencyCount) : 0,
    }))
    .sort((a, b) => b.errorRate - a.errorRate || b.avgLatencyMs - a.avgLatencyMs);
}

/**
 * Merges multiple test sessions' key aggregates into cumulative heatmap stats.
 */
export function mergeKeyAggregates(groups: readonly (readonly KeyAggregate[])[]): KeyAggregate[] {
  const map = new Map<
    string,
    { presses: number; errors: number; weightedLatency: number; pressesWithLatency: number }
  >();

  for (const group of groups) {
    for (const item of group) {
      let entry = map.get(item.key);
      if (!entry) {
        entry = { presses: 0, errors: 0, weightedLatency: 0, pressesWithLatency: 0 };
        map.set(item.key, entry);
      }
      entry.presses += item.presses;
      entry.errors += item.errors;
      if (item.avgLatencyMs > 0) {
        entry.weightedLatency += item.avgLatencyMs * item.presses;
        entry.pressesWithLatency += item.presses;
      }
    }
  }

  return Array.from(map.entries()).map(([key, e]) => ({
    key,
    presses: e.presses,
    errors: e.errors,
    errorRate: e.presses > 0 ? Math.round((e.errors / e.presses) * 1000) / 10 : 0,
    avgLatencyMs: e.pressesWithLatency > 0 ? Math.round(e.weightedLatency / e.pressesWithLatency) : 0,
  }));
}
