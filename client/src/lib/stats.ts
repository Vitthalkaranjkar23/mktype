import { mergeKeyAggregates } from "../engine/metrics";
import type { CompletedTestResult, KeyAggregate, TestMode } from "../engine/types";

export interface PersonalBestEntry {
  mode: TestMode;
  duration: number;
  label: string;
  wpm: number;
  rawWpm: number;
  accuracy: number;
  consistency: number;
  createdAt: string;
  resultId: string;
}

export interface ActivityDay {
  date: string; // YYYY-MM-DD
  count: number;
  avgWpm: number;
}

export interface ComputedStats {
  totalTests: number;
  completedTests: number;
  avgWpm: number;
  avgRawWpm: number;
  avgAccuracy: number;
  avgConsistency: number;
  bestWpm: number;
  totalChars: number;
  totalTimeSeconds: number;
  currentStreak: number;
  longestStreak: number;
  personalBests: PersonalBestEntry[];
  activityCalendar: ActivityDay[];
  keyHeatmap: KeyAggregate[];
}

export function formatModeDurationLabel(mode: TestMode, duration: number): string {
  switch (mode) {
    case "time":
      return `time ${duration}s`;
    case "words":
      return `words ${duration}`;
    case "quote":
      return duration === 1 ? "quote short" : duration === 2 ? "quote medium" : "quote long";
    case "zen":
      return "zen";
    case "custom":
      return "custom";
    default:
      return `${mode} ${duration}`;
  }
}

export function estimateTestSeconds(result: CompletedTestResult): number {
  if (result.mode === "time") return result.duration;
  if (result.samples && result.samples.length > 0) {
    return result.samples[result.samples.length - 1].second;
  }
  if (result.rawWpm > 0) {
    const totalChars =
      result.charsCorrect + result.charsIncorrect + result.charsExtra + result.charsMissed;
    return Math.max(1, Math.round((totalChars / 5 / result.rawWpm) * 60));
  }
  return 0;
}

function toDayKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function calculateStreaks(
  results: readonly CompletedTestResult[],
  now: Date = new Date(),
): { currentStreak: number; longestStreak: number } {
  if (results.length === 0) return { currentStreak: 0, longestStreak: 0 };

  const uniqueDays = Array.from(
    new Set(results.map((r) => toDayKey(new Date(r.createdAt)))),
  ).sort();

  if (uniqueDays.length === 0) return { currentStreak: 0, longestStreak: 0 };

  let longest = 1;
  let running = 1;
  for (let i = 1; i < uniqueDays.length; i++) {
    const prev = new Date(`${uniqueDays[i - 1]}T00:00:00`);
    const curr = new Date(`${uniqueDays[i]}T00:00:00`);
    const diffDays = Math.round((curr.getTime() - prev.getTime()) / 86_400_000);
    if (diffDays === 1) {
      running++;
      if (running > longest) longest = running;
    } else if (diffDays > 1) {
      running = 1;
    }
  }

  const daySet = new Set(uniqueDays);
  const todayKey = toDayKey(now);
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = toDayKey(yesterday);

  let current = 0;
  let cursor: Date | null = null;
  if (daySet.has(todayKey)) {
    cursor = new Date(`${todayKey}T00:00:00`);
  } else if (daySet.has(yesterdayKey)) {
    cursor = new Date(`${yesterdayKey}T00:00:00`);
  }

  while (cursor && daySet.has(toDayKey(cursor))) {
    current++;
    cursor.setDate(cursor.getDate() - 1);
  }

  return { currentStreak: current, longestStreak: longest };
}

export function isNewPersonalBest(
  candidate: CompletedTestResult,
  existing: readonly CompletedTestResult[],
): boolean {
  if (candidate.failed) return false;
  if (candidate.mode === "zen" || candidate.mode === "custom") return false;
  const sameBucket = existing.filter(
    (r) =>
      !r.failed &&
      r.id !== candidate.id &&
      r.mode === candidate.mode &&
      r.duration === candidate.duration,
  );
  if (sameBucket.length === 0) return candidate.wpm > 0;
  const maxExisting = Math.max(...sameBucket.map((r) => r.wpm));
  return candidate.wpm > maxExisting;
}

export function computePersonalBests(
  results: readonly CompletedTestResult[],
): PersonalBestEntry[] {
  const bestMap = new Map<string, CompletedTestResult>();

  for (const r of results) {
    if (r.failed) continue;
    if (r.mode === "zen" || r.mode === "custom") continue;
    const key = `${r.mode}:${r.duration}`;
    const prev = bestMap.get(key);
    if (!prev || r.wpm > prev.wpm || (r.wpm === prev.wpm && r.accuracy > prev.accuracy)) {
      bestMap.set(key, r);
    }
  }

  return Array.from(bestMap.values())
    .map((r) => ({
      mode: r.mode,
      duration: r.duration,
      label: formatModeDurationLabel(r.mode, r.duration),
      wpm: r.wpm,
      rawWpm: r.rawWpm,
      accuracy: r.accuracy,
      consistency: r.consistency,
      createdAt: r.createdAt,
      resultId: r.id,
    }))
    .sort((a, b) => a.mode.localeCompare(b.mode) || a.duration - b.duration);
}

export function buildActivityCalendar(
  results: readonly CompletedTestResult[],
  days = 84,
  now: Date = new Date(),
): ActivityDay[] {
  const grouped = new Map<string, { count: number; wpmSum: number }>();
  for (const r of results) {
    const day = toDayKey(new Date(r.createdAt));
    const entry = grouped.get(day) ?? { count: 0, wpmSum: 0 };
    entry.count += 1;
    entry.wpmSum += r.wpm;
    grouped.set(day, entry);
  }

  const out: ActivityDay[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - i);
    const key = toDayKey(d);
    const entry = grouped.get(key);
    out.push({
      date: key,
      count: entry?.count ?? 0,
      avgWpm: entry && entry.count > 0 ? Math.round(entry.wpmSum / entry.count) : 0,
    });
  }
  return out;
}

export function computeStats(
  results: readonly CompletedTestResult[],
  now: Date = new Date(),
): ComputedStats {
  const valid = results.filter((r) => !r.failed);
  const totalTests = results.length;
  const completedTests = valid.length;

  const avgWpm =
    completedTests > 0 ? Math.round(valid.reduce((s, r) => s + r.wpm, 0) / completedTests) : 0;
  const avgRawWpm =
    completedTests > 0 ? Math.round(valid.reduce((s, r) => s + r.rawWpm, 0) / completedTests) : 0;
  const avgAccuracy =
    completedTests > 0
      ? Math.round((valid.reduce((s, r) => s + r.accuracy, 0) / completedTests) * 10) / 10
      : 0;
  const avgConsistency =
    completedTests > 0
      ? Math.round((valid.reduce((s, r) => s + r.consistency, 0) / completedTests) * 10) / 10
      : 0;
  const bestWpm = completedTests > 0 ? Math.max(...valid.map((r) => r.wpm)) : 0;

  const totalChars = results.reduce(
    (sum, r) => sum + r.charsCorrect + r.charsIncorrect + r.charsExtra,
    0,
  );
  const totalTimeSeconds = results.reduce((sum, r) => sum + estimateTestSeconds(r), 0);

  const { currentStreak, longestStreak } = calculateStreaks(results, now);
  const personalBests = computePersonalBests(results);
  const activityCalendar = buildActivityCalendar(results, 84, now);
  const keyHeatmap = mergeKeyAggregates(
    results.map((r) => r.keyTimings ?? []).filter((g) => g.length > 0),
  );

  return {
    totalTests,
    completedTests,
    avgWpm,
    avgRawWpm,
    avgAccuracy,
    avgConsistency,
    bestWpm,
    totalChars,
    totalTimeSeconds,
    currentStreak,
    longestStreak,
    personalBests,
    activityCalendar,
    keyHeatmap,
  };
}
