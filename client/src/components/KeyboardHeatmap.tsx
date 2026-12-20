import { useState } from "react";
import type { KeyAggregate } from "../engine/types";

const ROWS: readonly (readonly string[])[] = [
  ["q", "w", "e", "r", "t", "y", "u", "i", "o", "p"],
  ["a", "s", "d", "f", "g", "h", "j", "k", "l", ";"],
  ["z", "x", "c", "v", "b", "n", "m", ",", ".", "/"],
];

interface KeyboardHeatmapProps {
  data: readonly KeyAggregate[];
  compact?: boolean;
}

export function KeyboardHeatmap({ data, compact = false }: KeyboardHeatmapProps) {
  const [metric, setMetric] = useState<"errors" | "latency">("errors");
  const map = new Map(data.map((d) => [d.key.toLowerCase(), d]));

  const maxErrorRate = Math.max(10, ...data.map((d) => d.errorRate));
  const maxLatency = Math.max(200, ...data.map((d) => d.avgLatencyMs));

  const getHeatStyle = (stat: KeyAggregate | undefined): { bg: string; label: string } => {
    if (!stat || stat.presses === 0) {
      return { bg: "var(--kf-surface)", label: "no data" };
    }
    if (metric === "errors") {
      if (stat.errorRate === 0) {
        return { bg: "color-mix(in srgb, var(--kf-accent) 18%, var(--kf-surface))", label: "0% err" };
      }
      const intensity = Math.min(1, stat.errorRate / maxErrorRate);
      const pct = Math.round(22 + intensity * 68);
      return {
        bg: `color-mix(in srgb, var(--kf-error) ${pct}%, var(--kf-surface))`,
        label: `${stat.errorRate}% err`,
      };
    }
    const norm = Math.min(1, stat.avgLatencyMs / maxLatency);
    if (norm < 0.45) {
      return {
        bg: "color-mix(in srgb, var(--kf-accent) 28%, var(--kf-surface))",
        label: `${stat.avgLatencyMs}ms`,
      };
    }
    const pct = Math.round(22 + ((norm - 0.45) / 0.55) * 65);
    return {
      bg: `color-mix(in srgb, var(--kf-error) ${pct}%, var(--kf-surface))`,
      label: `${stat.avgLatencyMs}ms`,
    };
  };

  return (
    <div className="w-full" aria-label="Virtual keyboard heatmap">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium uppercase tracking-wider text-sub">
          Key Heatmap ({metric === "errors" ? "error rate" : "avg latency"})
        </span>
        <div className="inline-flex rounded-lg border border-border bg-bg p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setMetric("errors")}
            className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
              metric === "errors" ? "bg-surface text-accent" : "text-sub hover:text-text"
            }`}
          >
            Errors
          </button>
          <button
            type="button"
            onClick={() => setMetric("latency")}
            className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
              metric === "latency" ? "bg-surface text-accent" : "text-sub hover:text-text"
            }`}
          >
            Latency
          </button>
        </div>
      </div>

      <div className="flex flex-col items-center gap-1.5 overflow-x-auto pb-1">
        {ROWS.map((row, rowIdx) => (
          <div
            key={rowIdx}
            className="flex items-center gap-1.5"
            style={{ paddingLeft: rowIdx === 1 ? "0.85rem" : rowIdx === 2 ? "1.7rem" : 0 }}
          >
            {row.map((key) => {
              const stat = map.get(key);
              const { bg, label } = getHeatStyle(stat);
              const tooltip = stat
                ? `${key.toUpperCase()} — ${stat.presses} presses, ${stat.errors} errors (${stat.errorRate}%), avg ${stat.avgLatencyMs}ms`
                : `${key.toUpperCase()} — no data yet`;
              return (
                <div
                  key={key}
                  title={tooltip}
                  aria-label={tooltip}
                  className={`flex flex-col items-center justify-center rounded-lg border border-border font-mono transition-colors ${
                    compact ? "h-8 w-8 text-xs sm:h-9 sm:w-9" : "h-10 w-8 text-xs sm:h-11 sm:w-11 sm:text-sm"
                  }`}
                  style={{ backgroundColor: bg }}
                >
                  <span className="font-semibold uppercase text-text">{key}</span>
                  {!compact && stat && (
                    <span className="hidden text-[9px] leading-none text-text/80 sm:block">
                      {label}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
