import { describe, expect, it } from "vitest";
import type { CompletedTestResult } from "../engine/types";
import {
  buildActivityCalendar,
  calculateStreaks,
  computePersonalBests,
  computeStats,
  isNewPersonalBest,
} from "./stats";

function makeResult(overrides: Partial<CompletedTestResult>): CompletedTestResult {
  return {
    id: overrides.id ?? Math.random().toString(36).slice(2),
    mode: "time",
    duration: 30,
    wpm: 70,
    rawWpm: 74,
    accuracy: 96,
    consistency: 88,
    charsCorrect: 175,
    charsIncorrect: 5,
    charsExtra: 0,
    charsMissed: 0,
    punctuation: false,
    numbers: false,
    difficulty: "normal",
    samples: [
      { second: 15, wpm: 68, rawWpm: 72, errors: 2 },
      { second: 30, wpm: 70, rawWpm: 74, errors: 3 },
    ],
    keyTimings: [],
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

describe("stats calculations", () => {
  it("computes personal bests per mode and duration", () => {
    const results = [
      makeResult({ mode: "time", duration: 15, wpm: 80 }),
      makeResult({ mode: "time", duration: 15, wpm: 95 }),
      makeResult({ mode: "time", duration: 30, wpm: 75 }),
      makeResult({ mode: "time", duration: 30, wpm: 110, failed: true }),
      makeResult({ mode: "zen", duration: 20, wpm: 140 }),
    ];

    const bests = computePersonalBests(results);
    expect(bests).toHaveLength(2);
    expect(bests.find((b) => b.duration === 15)?.wpm).toBe(95);
    expect(bests.find((b) => b.duration === 30)?.wpm).toBe(75);
  });

  it("detects new personal best accurately", () => {
    const existing = [makeResult({ id: "a", mode: "time", duration: 15, wpm: 85 })];
    expect(isNewPersonalBest(makeResult({ id: "b", mode: "time", duration: 15, wpm: 90 }), existing)).toBe(true);
    expect(isNewPersonalBest(makeResult({ id: "c", mode: "time", duration: 15, wpm: 80 }), existing)).toBe(false);
    expect(isNewPersonalBest(makeResult({ id: "d", mode: "time", duration: 60, wpm: 60 }), existing)).toBe(true);
    expect(isNewPersonalBest(makeResult({ id: "e", mode: "zen", duration: 10, wpm: 200 }), existing)).toBe(false);
  });

  it("calculates current and longest daily streaks", () => {
    const now = new Date("2026-12-20T12:00:00");
    const results = [
      makeResult({ createdAt: "2026-12-20T09:00:00" }),
      makeResult({ createdAt: "2026-12-19T18:00:00" }),
      makeResult({ createdAt: "2026-12-18T10:00:00" }),
      makeResult({ createdAt: "2026-12-10T10:00:00" }),
      makeResult({ createdAt: "2026-12-09T10:00:00" }),
      makeResult({ createdAt: "2026-12-08T10:00:00" }),
      makeResult({ createdAt: "2026-12-07T10:00:00" }),
    ];

    const streaks = calculateStreaks(results, now);
    expect(streaks.currentStreak).toBe(3);
    expect(streaks.longestStreak).toBe(4);
  });

  it("builds activity calendar and aggregate averages", () => {
    const now = new Date("2026-12-20T12:00:00");
    const results = [
      makeResult({ wpm: 60, accuracy: 94, createdAt: "2026-12-20T09:00:00" }),
      makeResult({ wpm: 80, accuracy: 98, createdAt: "2026-12-20T10:00:00" }),
    ];
    const cal = buildActivityCalendar(results, 7, now);
    expect(cal).toHaveLength(7);
    expect(cal[6].count).toBe(2);
    expect(cal[6].avgWpm).toBe(70);

    const stats = computeStats(results, now);
    expect(stats.avgWpm).toBe(70);
    expect(stats.avgAccuracy).toBe(96);
    expect(stats.bestWpm).toBe(80);
  });
});
