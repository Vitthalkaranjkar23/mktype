import { useState } from "react";
import { AtSign, Clock, FileText, Hash, Infinity as InfinityIcon, Quote, SlidersHorizontal, Type } from "lucide-react";
import type { QuoteLength, TestConfig, TestMode, TimeDuration, WordCount } from "../engine/types";
import { useSettingsStore } from "../stores/settingsStore";
import { Modal } from "./Modal";

const TIME_OPTIONS: readonly TimeDuration[] = [15, 30, 60, 120];
const WORD_OPTIONS: readonly WordCount[] = [10, 25, 50, 100];
const QUOTE_OPTIONS: readonly QuoteLength[] = ["short", "medium", "long"];

interface ModeBarProps {
  config: TestConfig;
  dimmed?: boolean;
  onConfigChange: (partial: Partial<TestConfig>) => void;
  onOptionsChange: (partial: Partial<TestConfig["options"]>) => void;
}

export function ModeBar({ config, dimmed = false, onConfigChange, onOptionsChange }: ModeBarProps) {
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const [customDraft, setCustomDraft] = useState(config.customText);
  const updateSettings = useSettingsStore((s) => s.updateSettings);
  const showKeyHeatmapBelow = useSettingsStore((s) => s.showKeyHeatmapBelow);

  const modes: { id: TestMode; label: string; icon: typeof Clock }[] = [
    { id: "time", label: "time", icon: Clock },
    { id: "words", label: "words", icon: Type },
    { id: "quote", label: "quote", icon: Quote },
    { id: "zen", label: "zen", icon: InfinityIcon },
    { id: "custom", label: "custom", icon: FileText },
  ];

  const handleModeClick = (mode: TestMode) => {
    if (mode === "custom") {
      setCustomDraft(config.customText);
      onConfigChange({ mode });
      if (!config.customText.trim()) setCustomOpen(true);
      return;
    }
    onConfigChange({ mode });
  };

  return (
    <>
      <div
        className={`mx-auto flex w-fit max-w-full flex-wrap items-center justify-center gap-x-2 gap-y-2 rounded-2xl border border-border bg-surface/90 px-3 py-2 text-xs shadow-sm transition-opacity duration-300 sm:text-sm ${
          dimmed ? "pointer-events-none opacity-0" : "opacity-100"
        }`}
        role="toolbar"
        aria-label="Test configuration"
      >
        {/* Modifiers */}
        {(config.mode === "time" || config.mode === "words") && (
          <>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onOptionsChange({ punctuation: !config.options.punctuation })}
                aria-pressed={config.options.punctuation}
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 font-medium transition-colors ${
                  config.options.punctuation ? "bg-bg text-accent" : "text-sub hover:text-text"
                }`}
              >
                <AtSign className="h-3.5 w-3.5" aria-hidden="true" />
                <span>punctuation</span>
              </button>
              <button
                type="button"
                onClick={() => onOptionsChange({ numbers: !config.options.numbers })}
                aria-pressed={config.options.numbers}
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 font-medium transition-colors ${
                  config.options.numbers ? "bg-bg text-accent" : "text-sub hover:text-text"
                }`}
              >
                <Hash className="h-3.5 w-3.5" aria-hidden="true" />
                <span>numbers</span>
              </button>
            </div>
            <span className="hidden h-4 w-px bg-border sm:inline-block" aria-hidden="true" />
          </>
        )}

        {/* Mode selector */}
        <div className="flex items-center gap-1" role="group" aria-label="Test mode">
          {modes.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => handleModeClick(id)}
              aria-pressed={config.mode === id}
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 font-medium transition-colors ${
                config.mode === id ? "bg-bg text-accent" : "text-sub hover:text-text"
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* Sub-options */}
        {config.mode !== "zen" && (
          <span className="hidden h-4 w-px bg-border sm:inline-block" aria-hidden="true" />
        )}

        {config.mode === "time" && (
          <div className="flex items-center gap-1" role="group" aria-label="Time duration">
            {TIME_OPTIONS.map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => onConfigChange({ timeDuration: sec })}
                aria-pressed={config.timeDuration === sec}
                className={`rounded-lg px-2 py-1 font-mono font-medium transition-colors ${
                  config.timeDuration === sec ? "bg-bg text-accent" : "text-sub hover:text-text"
                }`}
              >
                {sec}
              </button>
            ))}
          </div>
        )}

        {config.mode === "words" && (
          <div className="flex items-center gap-1" role="group" aria-label="Word count">
            {WORD_OPTIONS.map((count) => (
              <button
                key={count}
                type="button"
                onClick={() => onConfigChange({ wordCount: count })}
                aria-pressed={config.wordCount === count}
                className={`rounded-lg px-2 py-1 font-mono font-medium transition-colors ${
                  config.wordCount === count ? "bg-bg text-accent" : "text-sub hover:text-text"
                }`}
              >
                {count}
              </button>
            ))}
          </div>
        )}

        {config.mode === "quote" && (
          <div className="flex items-center gap-1" role="group" aria-label="Quote length">
            {QUOTE_OPTIONS.map((len) => (
              <button
                key={len}
                type="button"
                onClick={() => onConfigChange({ quoteLength: len })}
                aria-pressed={config.quoteLength === len}
                className={`rounded-lg px-2 py-1 font-medium transition-colors ${
                  config.quoteLength === len ? "bg-bg text-accent" : "text-sub hover:text-text"
                }`}
              >
                {len}
              </button>
            ))}
          </div>
        )}

        {config.mode === "custom" && (
          <button
            type="button"
            onClick={() => {
              setCustomDraft(config.customText);
              setCustomOpen(true);
            }}
            className="rounded-lg bg-bg px-2.5 py-1 font-medium text-accent transition-colors hover:bg-surface-hover"
          >
            edit text
          </button>
        )}

        <span className="hidden h-4 w-px bg-border sm:inline-block" aria-hidden="true" />

        <button
          type="button"
          onClick={() => setOptionsOpen(true)}
          aria-label="More typing options"
          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 font-medium text-sub transition-colors hover:bg-bg hover:text-text"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">options</span>
        </button>
      </div>

      {/* Advanced typing options modal */}
      <Modal open={optionsOpen} onClose={() => setOptionsOpen(false)} title="Typing Options">
        <div className="space-y-4 text-sm">
          <div>
            <label className="mb-1.5 block font-medium text-sub">Difficulty</label>
            <div className="grid grid-cols-3 gap-2">
              {(["normal", "expert", "master"] as const).map((diff) => (
                <button
                  key={diff}
                  type="button"
                  onClick={() => onOptionsChange({ difficulty: diff })}
                  className={`rounded-lg border px-3 py-2 font-medium capitalize transition-colors ${
                    config.options.difficulty === diff
                      ? "border-accent bg-bg text-accent"
                      : "border-border text-sub hover:text-text"
                  }`}
                >
                  {diff}
                </button>
              ))}
            </div>
            <p className="mt-1 text-xs text-sub">
              Expert fails on a word error submitted with space; Master fails on the first wrong keystroke.
            </p>
          </div>

          <div>
            <label className="mb-1.5 block font-medium text-sub">Stop on error</label>
            <div className="grid grid-cols-3 gap-2">
              {(["off", "letter", "word"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onOptionsChange({ stopOnError: mode })}
                  className={`rounded-lg border px-3 py-2 font-medium capitalize transition-colors ${
                    config.options.stopOnError === mode
                      ? "border-accent bg-bg text-accent"
                      : "border-border text-sub hover:text-text"
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {[
              {
                key: "backspace" as const,
                label: "Backspace allowed",
                desc: "Disable to force forward-only typing",
                checked: config.options.backspace,
              },
              {
                key: "blindMode" as const,
                label: "Blind mode",
                desc: "Hide mistakes until results screen",
                checked: config.options.blindMode,
              },
              {
                key: "tapeMode" as const,
                label: "Tape mode",
                desc: "Single horizontal scrolling line",
                checked: config.options.tapeMode,
              },
              {
                key: "freedomMode" as const,
                label: "Freedom mode",
                desc: "Backspace into previous correct words",
                checked: config.options.freedomMode,
              },
            ].map((opt) => (
              <label
                key={opt.key}
                className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-bg p-3 transition-colors hover:border-sub-alt"
              >
                <input
                  type="checkbox"
                  checked={opt.checked}
                  onChange={(e) => onOptionsChange({ [opt.key]: e.target.checked })}
                  className="mt-0.5 h-4 w-4 accent-[var(--kf-accent)]"
                />
                <span>
                  <span className="block font-medium text-text">{opt.label}</span>
                  <span className="block text-xs text-sub">{opt.desc}</span>
                </span>
              </label>
            ))}
          </div>

          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-border bg-bg px-3 py-2.5">
            <span>
              <span className="block font-medium text-text">Show live keyboard heatmap</span>
              <span className="block text-xs text-sub">Displays your key accuracy below the test</span>
            </span>
            <input
              type="checkbox"
              checked={showKeyHeatmapBelow}
              onChange={(e) => updateSettings({ showKeyHeatmapBelow: e.target.checked })}
              className="h-4 w-4 accent-[var(--kf-accent)]"
            />
          </label>
        </div>
      </Modal>

      {/* Custom text editor modal */}
      <Modal open={customOpen} onClose={() => setCustomOpen(false)} title="Custom Text">
        <div className="space-y-3">
          <textarea
            value={customDraft}
            onChange={(e) => setCustomDraft(e.target.value)}
            rows={6}
            placeholder="Paste or write your custom passage here..."
            aria-label="Custom typing passage"
            className="w-full rounded-xl border border-border bg-bg p-3 font-mono text-sm text-text placeholder:text-sub focus:border-accent focus:outline-none"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCustomOpen(false)}
              className="rounded-lg border border-border px-4 py-2 text-sm text-sub hover:text-text"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onConfigChange({ mode: "custom", customText: customDraft });
                setCustomOpen(false);
              }}
              className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-bg hover:bg-accent-hover"
            >
              Use Text
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}
