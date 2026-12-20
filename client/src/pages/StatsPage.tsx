import { useMemo, useState } from "react";
import { Award, Flame, History, Trash2, TrendingUp } from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { TestMode } from "../engine/types";
import { computeStats, formatModeDurationLabel } from "../lib/stats";
import { useAuthStore } from "../stores/authStore";
import { useResultsStore } from "../stores/resultsStore";
import { KeyboardHeatmap } from "../components/KeyboardHeatmap";

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  if (mins < 60) return `${mins}m ${seconds % 60}s`;
  const hrs = Math.floor(mins / 60);
  return `${hrs}h ${mins % 60}m`;
}

export function StatsPage() {
  const results = useResultsStore((s) => s.results);
  const clearResults = useResultsStore((s) => s.clearResults);
  const user = useAuthStore((s) => s.user);

  const [modeFilter, setModeFilter] = useState<TestMode | "all">("all");
  const [sortBy, setSortBy] = useState<"date" | "wpm" | "accuracy">("date");

  const stats = useMemo(() => computeStats(results), [results]);

  const filteredHistory = useMemo(() => {
    const base =
      modeFilter === "all" ? results : results.filter((r) => r.mode === modeFilter);
    return [...base].sort((a, b) => {
      if (sortBy === "wpm") return b.wpm - a.wpm;
      if (sortBy === "accuracy") return b.accuracy - a.accuracy;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [modeFilter, results, sortBy]);

  const progressData = useMemo(() => {
    const valid = results.filter((r) => !r.failed).slice(0, 40).reverse();
    return valid.map((r, i) => ({
      idx: i + 1,
      wpm: r.wpm,
      rawWpm: r.rawWpm,
      accuracy: r.accuracy,
      label: new Date(r.createdAt).toLocaleDateString(),
    }));
  }, [results]);

  const maxDayCount = Math.max(1, ...stats.activityCalendar.map((d) => d.count));

  return (
    <div className="mx-auto w-full max-w-6xl space-y-8 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text">Stats & Progress</h1>
          <p className="text-sm text-sub">
            {user
              ? `Synced to your account (${user.username}).`
              : "Stored locally in this browser. Sign in to sync across devices."}
          </p>
        </div>

        {!user && results.length > 0 && (
          <button
            type="button"
            onClick={() => {
              if (window.confirm("Clear all locally saved test history?")) {
                clearResults();
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-sub hover:border-error/50 hover:text-error"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Clear Local History</span>
          </button>
        )}
      </div>

      {/* Overview KPIs */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          { label: "Tests", value: stats.totalTests },
          { label: "Best WPM", value: stats.bestWpm, accent: true },
          { label: "Avg WPM", value: stats.avgWpm },
          { label: "Avg Acc", value: `${stats.avgAccuracy}%` },
          { label: "Streak", value: `${stats.currentStreak}d`, icon: Flame },
          { label: "Time Typed", value: formatDuration(stats.totalTimeSeconds) },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-2xl border border-border bg-surface p-4"
          >
            <div className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-sub">
              {kpi.icon && <kpi.icon className="h-3.5 w-3.5 text-accent" aria-hidden="true" />}
              <span>{kpi.label}</span>
            </div>
            <div
              className={`mt-1.5 font-mono text-2xl font-bold ${
                kpi.accent ? "text-accent" : "text-text"
              }`}
            >
              {kpi.value}
            </div>
          </div>
        ))}
      </div>

      {/* Personal Bests */}
      <section className="rounded-2xl border border-border bg-surface p-5">
        <div className="mb-4 flex items-center gap-2">
          <Award className="h-5 w-5 text-accent" aria-hidden="true" />
          <h2 className="text-base font-semibold text-text">Personal Bests</h2>
        </div>

        {stats.personalBests.length === 0 ? (
          <p className="text-sm text-sub">Complete a test to record your personal bests.</p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {stats.personalBests.map((pb) => (
              <div
                key={`${pb.mode}-${pb.duration}`}
                className="rounded-xl border border-border bg-bg p-3.5"
              >
                <div className="text-xs font-medium uppercase tracking-wider text-sub">
                  {pb.label}
                </div>
                <div className="mt-1 font-mono text-3xl font-bold text-accent">{pb.wpm}</div>
                <div className="mt-1 text-xs text-sub">
                  {pb.accuracy}% acc • {pb.consistency}% cons
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Progress Chart */}
      {progressData.length >= 2 && (
        <section className="rounded-2xl border border-border bg-surface p-5">
          <div className="mb-4 flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-accent" aria-hidden="true" />
            <h2 className="text-base font-semibold text-text">Recent Progress (last 40 tests)</h2>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%" minWidth={200} minHeight={200}>
              <LineChart data={progressData} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
                <CartesianGrid stroke="var(--kf-border)" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="idx" stroke="var(--kf-sub)" tick={{ fontSize: 11 }} tickLine={false} />
                <YAxis stroke="var(--kf-sub)" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--kf-bg)",
                    borderColor: "var(--kf-border)",
                    borderRadius: "10px",
                    fontSize: "12px",
                    color: "var(--kf-text)",
                  }}
                />
                <Line type="monotone" dataKey="wpm" name="WPM" stroke="var(--kf-accent)" strokeWidth={2.5} dot={{ r: 2 }} />
                <Line type="monotone" dataKey="rawWpm" name="Raw WPM" stroke="var(--kf-sub)" strokeWidth={1.5} strokeDasharray="4 4" dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      {/* Activity Calendar */}
      <section className="rounded-2xl border border-border bg-surface p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-text">Activity Calendar (12 weeks)</h2>
          <span className="text-xs text-sub">
            Longest streak: <strong className="text-text">{stats.longestStreak} days</strong>
          </span>
        </div>
        <div className="grid grid-cols-12 gap-1.5 sm:grid-cols-[repeat(21,minmax(0,1fr))]">
          {stats.activityCalendar.map((day) => {
            const intensity = day.count === 0 ? 0 : Math.min(1, 0.25 + (day.count / maxDayCount) * 0.75);
            return (
              <div
                key={day.date}
                title={`${day.date}: ${day.count} test${day.count === 1 ? "" : "s"}${day.count > 0 ? ` (avg ${day.avgWpm} WPM)` : ""}`}
                className="aspect-square rounded border border-border/60"
                style={{
                  backgroundColor:
                    intensity === 0
                      ? "var(--kf-bg)"
                      : `color-mix(in srgb, var(--kf-accent) ${Math.round(intensity * 100)}%, var(--kf-bg))`,
                }}
              />
            );
          })}
        </div>
      </section>

      {/* Cumulative Key Heatmap */}
      {stats.keyHeatmap.length > 0 && (
        <section className="rounded-2xl border border-border bg-surface p-5">
          <KeyboardHeatmap data={stats.keyHeatmap} />
        </section>
      )}

      {/* History Table */}
      <section className="rounded-2xl border border-border bg-surface p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-accent" aria-hidden="true" />
            <h2 className="text-base font-semibold text-text">History ({filteredHistory.length})</h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              aria-label="Filter by mode"
              value={modeFilter}
              onChange={(e) => setModeFilter(e.target.value as TestMode | "all")}
              className="rounded-lg border border-border bg-bg px-2.5 py-1.5 text-text focus:border-accent focus:outline-none"
            >
              <option value="all">All modes</option>
              <option value="time">Time</option>
              <option value="words">Words</option>
              <option value="quote">Quote</option>
              <option value="zen">Zen</option>
              <option value="custom">Custom</option>
            </select>

            <select
              aria-label="Sort history"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as "date" | "wpm" | "accuracy")}
              className="rounded-lg border border-border bg-bg px-2.5 py-1.5 text-text focus:border-accent focus:outline-none"
            >
              <option value="date">Newest first</option>
              <option value="wpm">Highest WPM</option>
              <option value="accuracy">Highest accuracy</option>
            </select>
          </div>
        </div>

        {filteredHistory.length === 0 ? (
          <p className="py-8 text-center text-sm text-sub">No tests match this filter yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs uppercase tracking-wider text-sub">
                  <th className="py-2.5 pr-4">WPM</th>
                  <th className="py-2.5 pr-4">Raw</th>
                  <th className="py-2.5 pr-4">Acc</th>
                  <th className="py-2.5 pr-4">Cons</th>
                  <th className="py-2.5 pr-4">Mode</th>
                  <th className="py-2.5 pr-4">Chars</th>
                  <th className="py-2.5">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60 font-mono text-xs sm:text-sm">
                {filteredHistory.slice(0, 60).map((r) => (
                  <tr key={r.id} className="hover:bg-bg/50">
                    <td className="py-2.5 pr-4 font-semibold text-accent">
                      {r.wpm}
                      {r.failed && <span className="ml-1.5 text-[10px] text-error">FAIL</span>}
                    </td>
                    <td className="py-2.5 pr-4 text-sub">{r.rawWpm}</td>
                    <td className="py-2.5 pr-4 text-text">{r.accuracy}%</td>
                    <td className="py-2.5 pr-4 text-sub">{r.consistency}%</td>
                    <td className="py-2.5 pr-4 font-sans text-xs text-sub">
                      {formatModeDurationLabel(r.mode, r.duration)}
                    </td>
                    <td className="py-2.5 pr-4 text-xs text-sub">
                      {r.charsCorrect}/{r.charsIncorrect}/{r.charsExtra}/{r.charsMissed}
                    </td>
                    <td className="py-2.5 font-sans text-xs text-sub">
                      {new Date(r.createdAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
