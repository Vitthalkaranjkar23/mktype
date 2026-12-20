import { useEffect, useState } from "react";
import { Medal, Trophy } from "lucide-react";
import { apiRequest } from "../lib/api";

interface LeaderboardEntry {
  rank: number;
  username: string;
  wpm: number;
  rawWpm: number;
  accuracy: number;
  consistency: number;
  createdAt: string;
}

type LeaderboardMode = "time" | "words";
type LeaderboardPeriod = "daily" | "weekly" | "all";

const DURATIONS: Record<LeaderboardMode, number[]> = {
  time: [15, 30, 60, 120],
  words: [10, 25, 50, 100],
};

export function LeaderboardPage() {
  const [mode, setMode] = useState<LeaderboardMode>("time");
  const [duration, setDuration] = useState<number>(60);
  const [period, setPeriod] = useState<LeaderboardPeriod>("all");
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    apiRequest<{ entries: LeaderboardEntry[] }>(
      `/leaderboard?mode=${mode}&duration=${duration}&period=${period}`,
    )
      .then((data) => {
        if (active) {
          setEntries(data.entries);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Could not load leaderboard.");
          setEntries([]);
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [mode, duration, period]);

  const handleModeChange = (nextMode: LeaderboardMode) => {
    setMode(nextMode);
    setDuration(nextMode === "time" ? 60 : 25);
  };

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Trophy className="h-7 w-7 text-accent" aria-hidden="true" />
          <div>
            <h1 className="text-2xl font-bold text-text">Leaderboard</h1>
            <p className="text-sm text-sub">Top 50 verified scores. Usernames only.</p>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-surface p-3 text-sm">
        <div className="flex items-center gap-1">
          {(["time", "words"] as LeaderboardMode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => handleModeChange(m)}
              className={`rounded-lg px-3 py-1.5 font-medium capitalize ${
                mode === m ? "bg-bg text-accent" : "text-sub hover:text-text"
              }`}
            >
              {m}
            </button>
          ))}
        </div>

        <span className="h-5 w-px bg-border" aria-hidden="true" />

        <div className="flex items-center gap-1">
          {DURATIONS[mode].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDuration(d)}
              className={`rounded-lg px-2.5 py-1.5 font-mono font-medium ${
                duration === d ? "bg-bg text-accent" : "text-sub hover:text-text"
              }`}
            >
              {d}
              {mode === "time" ? "s" : ""}
            </button>
          ))}
        </div>

        <span className="h-5 w-px bg-border" aria-hidden="true" />

        <div className="flex items-center gap-1">
          {(["daily", "weekly", "all"] as LeaderboardPeriod[]).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              className={`rounded-lg px-3 py-1.5 font-medium capitalize ${
                period === p ? "bg-bg text-accent" : "text-sub hover:text-text"
              }`}
            >
              {p === "all" ? "All-time" : p}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-border bg-surface p-4 sm:p-5">
        {loading ? (
          <div className="py-12 text-center text-sm text-sub">Loading leaderboard...</div>
        ) : error ? (
          <div className="py-12 text-center text-sm text-error">{error}</div>
        ) : entries.length === 0 ? (
          <div className="py-12 text-center text-sm text-sub">
            No leaderboard entries yet for this category. Be the first!
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs uppercase tracking-wider text-sub">
                  <th className="py-2.5 pr-4">#</th>
                  <th className="py-2.5 pr-4">User</th>
                  <th className="py-2.5 pr-4">WPM</th>
                  <th className="py-2.5 pr-4">Raw</th>
                  <th className="py-2.5 pr-4">Accuracy</th>
                  <th className="py-2.5 pr-4">Consistency</th>
                  <th className="py-2.5">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60 font-mono text-xs sm:text-sm">
                {entries.map((entry) => (
                  <tr key={`${entry.rank}-${entry.username}`} className="hover:bg-bg/50">
                    <td className="py-3 pr-4 font-semibold text-sub">
                      {entry.rank <= 3 ? (
                        <span className="inline-flex items-center gap-1 text-accent">
                          <Medal className="h-4 w-4" aria-hidden="true" />
                          {entry.rank}
                        </span>
                      ) : (
                        entry.rank
                      )}
                    </td>
                    <td className="py-3 pr-4 font-sans font-medium text-text">
                      {entry.username}
                    </td>
                    <td className="py-3 pr-4 font-bold text-accent">{entry.wpm}</td>
                    <td className="py-3 pr-4 text-sub">{entry.rawWpm}</td>
                    <td className="py-3 pr-4 text-text">{entry.accuracy}%</td>
                    <td className="py-3 pr-4 text-sub">{entry.consistency}%</td>
                    <td className="py-3 font-sans text-xs text-sub">
                      {new Date(entry.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
