import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Award,
  Check,
  Copy,
  Keyboard,
  RefreshCw,
  RotateCcw,
} from "lucide-react";
import {
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Scatter,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { CompletedTestResult } from "../engine/types";
import { formatModeDurationLabel } from "../lib/stats";
import { KeyboardHeatmap } from "./KeyboardHeatmap";

interface ResultsViewProps {
  result: CompletedTestResult;
  isPersonalBest: boolean;
  onNextTest: () => void;
  onRetrySameText?: () => void;
}

export function ResultsView({
  result,
  isPersonalBest,
  onNextTest,
  onRetrySameText,
}: ResultsViewProps) {
  const [showHeatmap, setShowHeatmap] = useState(true);
  const [copied, setCopied] = useState(false);

  // Keyboard shortcuts: Tab+Enter restart, Esc/Enter next test
  useEffect(() => {
    let tabPressed = false;
    let timer: number | null = null;

    const onKeyDown = (e: KeyboardEvent) => {
      if (document.querySelector("[role='dialog']")) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;

      if (e.key === "Tab") {
        tabPressed = true;
        if (timer) window.clearTimeout(timer);
        timer = window.setTimeout(() => {
          tabPressed = false;
        }, 1200);
        return;
      }

      if (tabPressed && e.key === "Enter") {
        e.preventDefault();
        tabPressed = false;
        if (onRetrySameText) onRetrySameText();
        else onNextTest();
        return;
      }

      if (e.key === "Escape" || e.key === "Enter") {
        if (target?.tagName === "BUTTON" && e.key === "Enter") return;
        e.preventDefault();
        onNextTest();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      if (timer) window.clearTimeout(timer);
    };
  }, [onNextTest, onRetrySameText]);

  const handleCopySummary = async () => {
    const text = `KeyFlow — ${result.wpm} WPM | ${result.accuracy}% acc | ${result.rawWpm} raw | ${result.consistency}% consistency (${formatModeDurationLabel(result.mode, result.duration)})`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  const chartData =
    result.samples.length > 0
      ? result.samples.map((s) => ({
          second: s.second,
          wpm: s.wpm,
          rawWpm: s.rawWpm,
          errorDot: s.errors > 0 ? s.errors : null,
          errors: s.errors,
        }))
      : [
          {
            second: 1,
            wpm: result.wpm,
            rawWpm: result.rawWpm,
            errorDot: result.charsIncorrect > 0 ? result.charsIncorrect : null,
            errors: result.charsIncorrect,
          },
        ];

  const modeLabel = formatModeDurationLabel(result.mode, result.duration);

  return (
    <section
      role="region"
      aria-label="Test results"
      className="mx-auto w-full max-w-5xl space-y-6"
    >
      {result.failed && (
        <div
          role="alert"
          className="flex items-center gap-3 rounded-2xl border border-error/40 bg-error/10 px-4 py-3 text-sm text-error"
        >
          <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{result.failReason || "Test ended early due to difficulty rules."}</span>
        </div>
      )}

      {/* Top stats + chart grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[200px_1fr]">
        <div className="flex flex-row flex-wrap items-baseline justify-between gap-6 lg:flex-col lg:justify-center lg:gap-4">
          <div>
            <div className="flex items-center gap-2 text-sm font-medium uppercase tracking-wider text-sub">
              <span>wpm</span>
              {isPersonalBest && (
                <span className="inline-flex items-center gap-1 rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-accent">
                  <Award className="h-3 w-3" aria-hidden="true" />
                  PB
                </span>
              )}
            </div>
            <div className="font-mono text-6xl font-bold leading-none text-accent sm:text-7xl">
              {result.wpm}
            </div>
          </div>

          <div>
            <div className="text-sm font-medium uppercase tracking-wider text-sub">acc</div>
            <div className="font-mono text-5xl font-bold leading-none text-text">
              {result.accuracy}%
            </div>
          </div>
        </div>

        {/* WPM over time chart */}
        <div className="rounded-2xl border border-border bg-surface p-4">
          <div className="mb-2 flex items-center justify-between text-xs text-sub">
            <span className="font-medium uppercase tracking-wider">Speed & Errors Over Time</span>
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-accent" />
                wpm
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-0.5 w-3 bg-sub" />
                raw
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-error" />
                errors
              </span>
            </div>
          </div>

          <div className="h-56 w-full sm:h-64">
            <ResponsiveContainer width="100%" height="100%" minWidth={200} minHeight={200}>
              <ComposedChart data={chartData} margin={{ top: 8, right: 10, bottom: 0, left: -12 }}>
                <CartesianGrid stroke="var(--kf-border)" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="second"
                  stroke="var(--kf-sub)"
                  tick={{ fontSize: 11 }}
                  tickLine={false}
                  axisLine={{ stroke: "var(--kf-border)" }}
                />
                <YAxis
                  yAxisId="wpm"
                  stroke="var(--kf-sub)"
                  tick={{ fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  domain={[0, "auto"]}
                />
                <YAxis
                  yAxisId="err"
                  orientation="right"
                  stroke="var(--kf-error)"
                  tick={{ fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  allowDecimals={false}
                  domain={[0, (dataMax: number) => Math.max(3, dataMax + 1)]}
                  hide
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--kf-bg)",
                    borderColor: "var(--kf-border)",
                    borderRadius: "10px",
                    fontSize: "12px",
                    color: "var(--kf-text)",
                  }}
                  labelFormatter={(sec) => `Second ${sec}`}
                />
                <Line
                  yAxisId="wpm"
                  type="monotone"
                  dataKey="rawWpm"
                  name="Raw WPM"
                  stroke="var(--kf-sub)"
                  strokeWidth={2}
                  strokeDasharray="4 4"
                  dot={false}
                  isAnimationActive={false}
                />
                <Line
                  yAxisId="wpm"
                  type="monotone"
                  dataKey="wpm"
                  name="WPM"
                  stroke="var(--kf-accent)"
                  strokeWidth={2.5}
                  dot={false}
                  activeDot={{ r: 4, fill: "var(--kf-accent)" }}
                  isAnimationActive={false}
                />
                <Scatter
                  yAxisId="err"
                  dataKey="errorDot"
                  name="Errors"
                  fill="var(--kf-error)"
                  isAnimationActive={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Detailed metrics strip */}
      <div className="grid grid-cols-2 gap-3 rounded-2xl border border-border bg-surface p-4 sm:grid-cols-3 lg:grid-cols-5">
        <div>
          <div className="text-xs uppercase tracking-wider text-sub">test type</div>
          <div className="mt-1 font-mono text-sm font-semibold text-text">
            {modeLabel}
            {result.punctuation ? " • punct" : ""}
            {result.numbers ? " • nums" : ""}
          </div>
          {result.difficulty !== "normal" && (
            <div className="text-xs capitalize text-accent">{result.difficulty}</div>
          )}
        </div>
        <div>
          <div className="text-xs uppercase tracking-wider text-sub">raw wpm</div>
          <div className="mt-1 font-mono text-xl font-semibold text-text">{result.rawWpm}</div>
        </div>
        <div>
          <div className="text-xs uppercase tracking-wider text-sub">consistency</div>
          <div className="mt-1 font-mono text-xl font-semibold text-text">
            {result.consistency}%
          </div>
        </div>
        <div>
          <div className="text-xs uppercase tracking-wider text-sub">characters</div>
          <div
            className="mt-1 font-mono text-sm font-semibold text-text"
            title="correct / incorrect / extra / missed"
          >
            <span className="text-text">{result.charsCorrect}</span>
            <span className="text-sub">/</span>
            <span className="text-error">{result.charsIncorrect}</span>
            <span className="text-sub">/</span>
            <span className="text-error-extra">{result.charsExtra}</span>
            <span className="text-sub">/</span>
            <span className="text-sub">{result.charsMissed}</span>
          </div>
          <div className="text-[11px] text-sub">cor / err / ext / miss</div>
        </div>
        <div>
          <div className="text-xs uppercase tracking-wider text-sub">duration</div>
          <div className="mt-1 font-mono text-xl font-semibold text-text">
            {result.samples.length > 0 ? `${result.samples[result.samples.length - 1].second}s` : `${result.duration}s`}
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={onNextTest}
          className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-bg transition-colors hover:bg-accent-hover"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          <span>Next Test</span>
        </button>

        {onRetrySameText && (
          <button
            type="button"
            onClick={onRetrySameText}
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-4 py-2.5 text-sm font-medium text-text transition-colors hover:bg-surface-hover"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Retry Same</span>
          </button>
        )}

        <button
          type="button"
          onClick={handleCopySummary}
          className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-4 py-2.5 text-sm font-medium text-sub transition-colors hover:text-text"
        >
          {copied ? (
            <>
              <Check className="h-4 w-4 text-accent" aria-hidden="true" />
              <span className="text-accent">Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" aria-hidden="true" />
              <span>Copy Summary</span>
            </>
          )}
        </button>

        {result.keyTimings && result.keyTimings.length > 0 && (
          <button
            type="button"
            onClick={() => setShowHeatmap((v) => !v)}
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-4 py-2.5 text-sm font-medium text-sub transition-colors hover:text-text"
          >
            <Keyboard className="h-4 w-4" aria-hidden="true" />
            <span>{showHeatmap ? "Hide Heatmap" : "Show Heatmap"}</span>
          </button>
        )}
      </div>

      {/* Shortcut hint */}
      <p className="text-center text-xs text-sub">
        <kbd className="rounded bg-surface px-1.5 py-0.5 font-mono text-[11px] text-text">enter</kbd>
        {" or "}
        <kbd className="rounded bg-surface px-1.5 py-0.5 font-mono text-[11px] text-text">esc</kbd>
        {" next test • "}
        <kbd className="rounded bg-surface px-1.5 py-0.5 font-mono text-[11px] text-text">tab + enter</kbd>
        {" retry"}
      </p>

      {/* Session key heatmap */}
      {showHeatmap && result.keyTimings && result.keyTimings.length > 0 && (
        <div className="rounded-2xl border border-border bg-surface p-5">
          <KeyboardHeatmap data={result.keyTimings} />
        </div>
      )}
    </section>
  );
}
