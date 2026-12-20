import { useRef, useState } from "react";
import { Download, Palette, RotateCcw, Upload, Volume2 } from "lucide-react";
import type { CaretStyle } from "../engine/types";
import { playKeySound, type SoundProfile } from "../lib/audio";
import { useAuthStore } from "../stores/authStore";
import { useSettingsStore } from "../stores/settingsStore";
import { FONT_OPTIONS, THEMES, type ThemePalette } from "../themes/themes";

const CUSTOM_COLOR_FIELDS: { key: keyof ThemePalette; label: string }[] = [
  { key: "bg", label: "Background" },
  { key: "surface", label: "Surface" },
  { key: "text", label: "Text" },
  { key: "sub", label: "Subtle Text" },
  { key: "accent", label: "Accent" },
  { key: "error", label: "Error" },
  { key: "caret", label: "Caret" },
  { key: "border", label: "Border" },
];

export function SettingsPage() {
  const settings = useSettingsStore();
  const saveSettingsToServer = useAuthStore((s) => s.saveSettingsToServer);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importMessage, setImportMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const persistRemote = () => {
    void saveSettingsToServer();
  };

  const handleExport = () => {
    const json = settings.exportJson();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "keyflow-settings.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    const res = settings.importJson(text);
    if (res.ok) {
      setImportMessage({ type: "ok", text: "Settings imported successfully." });
      persistRemote();
    } else {
      setImportMessage({ type: "err", text: res.error || "Invalid settings file." });
    }
  };

  return (
    <div className="mx-auto w-full max-w-5xl space-y-8 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text">Settings</h1>
          <p className="text-sm text-sub">
            Customize themes, typography, caret behavior, sounds, and backup your preferences.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-2 text-xs font-medium text-text hover:bg-surface-hover"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export JSON</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-2 text-xs font-medium text-text hover:bg-surface-hover"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Import JSON</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={(e) => {
              void handleImportFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            onClick={() => {
              settings.resetSettings();
              persistRemote();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-2 text-xs font-medium text-sub hover:text-error"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {importMessage && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-2.5 text-sm ${
            importMessage.type === "ok"
              ? "border-accent/40 bg-accent/10 text-accent"
              : "border-error/40 bg-error/10 text-error"
          }`}
        >
          {importMessage.text}
        </div>
      )}

      {/* Themes gallery */}
      <section className="rounded-2xl border border-border bg-surface p-5">
        <div className="mb-4 flex items-center gap-2">
          <Palette className="h-5 w-5 text-accent" aria-hidden="true" />
          <h2 className="text-base font-semibold text-text">Themes ({THEMES.length})</h2>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {THEMES.map((theme) => {
            const active = !settings.useCustomTheme && settings.themeId === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                onClick={() => {
                  settings.setTheme(theme.id);
                  persistRemote();
                }}
                aria-pressed={active}
                className={`flex flex-col gap-2 rounded-xl border p-3 text-left transition-all ${
                  active
                    ? "border-accent ring-1 ring-accent"
                    : "border-border hover:border-sub-alt"
                }`}
                style={{ backgroundColor: theme.palette.bg }}
              >
                <span
                  className="text-sm font-semibold"
                  style={{ color: theme.palette.text }}
                >
                  {theme.name}
                </span>
                <div className="flex items-center gap-1.5">
                  {[
                    theme.palette.accent,
                    theme.palette.text,
                    theme.palette.sub,
                    theme.palette.error,
                  ].map((color, idx) => (
                    <span
                      key={idx}
                      className="h-3 w-3 rounded-full border border-black/15"
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </div>
              </button>
            );
          })}
        </div>

        {/* Custom Theme Editor */}
        <div className="mt-6 border-t border-border pt-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-text">Custom Theme Editor</h3>
              <p className="text-xs text-sub">Pick custom colors to preview and save immediately.</p>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-sub">
              <input
                type="checkbox"
                checked={settings.useCustomTheme}
                onChange={(e) => {
                  settings.updateSettings({ useCustomTheme: e.target.checked });
                  persistRemote();
                }}
                className="accent-[var(--kf-accent)]"
              />
              <span>Use custom theme</span>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {CUSTOM_COLOR_FIELDS.map(({ key, label }) => (
              <label
                key={key}
                className="flex items-center justify-between gap-2 rounded-xl border border-border bg-bg px-3 py-2 text-xs"
              >
                <span className="text-sub">{label}</span>
                <input
                  type="color"
                  value={settings.customPalette[key]}
                  onChange={(e) => {
                    settings.updateCustomPalette({ [key]: e.target.value });
                    persistRemote();
                  }}
                  aria-label={`${label} color`}
                  className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
                />
              </label>
            ))}
          </div>
        </div>
      </section>

      {/* Typography & Caret */}
      <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="space-y-4 rounded-2xl border border-border bg-surface p-5">
          <h2 className="text-base font-semibold text-text">Typography</h2>

          <div>
            <label htmlFor="font-family" className="mb-1.5 block text-xs font-medium text-sub">
              Font family
            </label>
            <select
              id="font-family"
              value={settings.fontFamily}
              onChange={(e) => {
                settings.updateSettings({ fontFamily: e.target.value });
                persistRemote();
              }}
              className="w-full rounded-xl border border-border bg-bg px-3 py-2 text-sm text-text focus:border-accent focus:outline-none"
            >
              {FONT_OPTIONS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs font-medium">
              <label htmlFor="font-size" className="text-sub">
                Font size
              </label>
              <span className="font-mono text-accent">{settings.fontSize}px</span>
            </div>
            <input
              id="font-size"
              type="range"
              min={18}
              max={38}
              step={1}
              value={settings.fontSize}
              onChange={(e) => {
                settings.updateSettings({ fontSize: Number(e.target.value) });
                persistRemote();
              }}
              className="w-full accent-[var(--kf-accent)]"
            />
          </div>

          <div
            className="rounded-xl border border-border bg-bg p-3 font-mono text-text"
            style={{ fontSize: `${Math.min(settings.fontSize, 28)}px` }}
          >
            The quick river flows clearly.
          </div>
        </div>

        <div className="space-y-4 rounded-2xl border border-border bg-surface p-5">
          <h2 className="text-base font-semibold text-text">Caret & Display</h2>

          <div>
            <span className="mb-1.5 block text-xs font-medium text-sub">Caret style</span>
            <div className="grid grid-cols-3 gap-2">
              {(["line", "block", "underline"] as CaretStyle[]).map((style) => (
                <button
                  key={style}
                  type="button"
                  onClick={() => {
                    settings.updateSettings({ caretStyle: style });
                    persistRemote();
                  }}
                  aria-pressed={settings.caretStyle === style}
                  className={`rounded-xl border px-3 py-2 text-sm font-medium capitalize ${
                    settings.caretStyle === style
                      ? "border-accent bg-bg text-accent"
                      : "border-border text-sub hover:text-text"
                  }`}
                >
                  {style}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            {[
              {
                key: "smoothCaret" as const,
                label: "Smooth caret animation",
                checked: settings.smoothCaret,
              },
              {
                key: "showLiveWpm" as const,
                label: "Show live WPM during test",
                checked: settings.showLiveWpm,
              },
              {
                key: "showProgressBar" as const,
                label: "Show live progress bar",
                checked: settings.showProgressBar,
              },
              {
                key: "reducedMotion" as const,
                label: "Reduced motion mode",
                checked: settings.reducedMotion,
              },
            ].map((item) => (
              <label
                key={item.key}
                className="flex cursor-pointer items-center justify-between rounded-xl border border-border bg-bg px-3 py-2.5 text-sm"
              >
                <span className="text-text">{item.label}</span>
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={(e) => {
                    settings.updateSettings({ [item.key]: e.target.checked });
                    persistRemote();
                  }}
                  className="h-4 w-4 accent-[var(--kf-accent)]"
                />
              </label>
            ))}
          </div>
        </div>
      </section>

      {/* Sound Settings */}
      <section className="rounded-2xl border border-border bg-surface p-5">
        <div className="mb-4 flex items-center gap-2">
          <Volume2 className="h-5 w-5 text-accent" aria-hidden="true" />
          <h2 className="text-base font-semibold text-text">Synthesized Keypress Sounds</h2>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {(["off", "click", "mechanical", "soft", "typewriter"] as SoundProfile[]).map((profile) => (
            <button
              key={profile}
              type="button"
              onClick={() => {
                settings.updateSettings({ soundProfile: profile });
                if (profile !== "off") {
                  playKeySound(profile, false, settings.soundVolume);
                }
                persistRemote();
              }}
              aria-pressed={settings.soundProfile === profile}
              className={`rounded-xl border px-3 py-2 text-sm font-medium capitalize transition-colors ${
                settings.soundProfile === profile
                  ? "border-accent bg-bg text-accent"
                  : "border-border text-sub hover:text-text"
              }`}
            >
              {profile}
            </button>
          ))}
        </div>

        <div className="mt-4 max-w-sm">
          <div className="mb-1 flex items-center justify-between text-xs text-sub">
            <label htmlFor="sound-vol">Volume</label>
            <span className="font-mono">{Math.round(settings.soundVolume * 100)}%</span>
          </div>
          <input
            id="sound-vol"
            type="range"
            min={0.1}
            max={1}
            step={0.05}
            value={settings.soundVolume}
            onChange={(e) => {
              const vol = Number(e.target.value);
              settings.updateSettings({ soundVolume: vol });
              persistRemote();
            }}
            className="w-full accent-[var(--kf-accent)]"
          />
        </div>
      </section>
    </div>
  );
}
