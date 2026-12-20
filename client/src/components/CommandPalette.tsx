import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  BarChart3,
  Keyboard,
  Palette,
  Search,
  Settings,
  Sliders,
  Trophy,
  User,
  Volume2,
} from "lucide-react";
import { THEMES } from "../themes/themes";
import { useSettingsStore } from "../stores/settingsStore";
import { useAuthStore } from "../stores/authStore";
import type { SoundProfile } from "../lib/audio";
import type { CaretStyle } from "../engine/types";

interface CommandItem {
  id: string;
  group: string;
  label: string;
  hint?: string;
  icon: typeof Search;
  action: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
}

export function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const navigate = useNavigate();

  const setTheme = useSettingsStore((s) => s.setTheme);
  const updateSettings = useSettingsStore((s) => s.updateSettings);
  const updateTestConfig = useSettingsStore((s) => s.updateTestConfig);
  const updateTestOptions = useSettingsStore((s) => s.updateTestOptions);
  const testConfig = useSettingsStore((s) => s.testConfig);
  const focusMode = useSettingsStore((s) => s.focusMode);
  const saveSettingsToServer = useAuthStore((s) => s.saveSettingsToServer);

  const items = useMemo<CommandItem[]>(() => {
    const syncAndClose = (fn: () => void) => () => {
      fn();
      void saveSettingsToServer();
      onClose();
    };

    const nav: CommandItem[] = [
      { id: "nav-test", group: "Navigate", label: "Typing Test", icon: Keyboard, action: () => { navigate("/"); onClose(); } },
      { id: "nav-leaderboard", group: "Navigate", label: "Leaderboard", icon: Trophy, action: () => { navigate("/leaderboard"); onClose(); } },
      { id: "nav-stats", group: "Navigate", label: "Stats & History", icon: BarChart3, action: () => { navigate("/stats"); onClose(); } },
      { id: "nav-settings", group: "Navigate", label: "Settings & Themes", icon: Settings, action: () => { navigate("/settings"); onClose(); } },
      { id: "nav-account", group: "Navigate", label: "Account", icon: User, action: () => { navigate("/account"); onClose(); } },
    ];

    const modes: CommandItem[] = [
      { id: "mode-t15", group: "Mode", label: "Time 15s", icon: Keyboard, action: syncAndClose(() => { updateTestConfig({ mode: "time", timeDuration: 15 }); navigate("/"); }) },
      { id: "mode-t30", group: "Mode", label: "Time 30s", icon: Keyboard, action: syncAndClose(() => { updateTestConfig({ mode: "time", timeDuration: 30 }); navigate("/"); }) },
      { id: "mode-t60", group: "Mode", label: "Time 60s", icon: Keyboard, action: syncAndClose(() => { updateTestConfig({ mode: "time", timeDuration: 60 }); navigate("/"); }) },
      { id: "mode-t120", group: "Mode", label: "Time 120s", icon: Keyboard, action: syncAndClose(() => { updateTestConfig({ mode: "time", timeDuration: 120 }); navigate("/"); }) },
      { id: "mode-w10", group: "Mode", label: "Words 10", icon: Keyboard, action: syncAndClose(() => { updateTestConfig({ mode: "words", wordCount: 10 }); navigate("/"); }) },
      { id: "mode-w25", group: "Mode", label: "Words 25", icon: Keyboard, action: syncAndClose(() => { updateTestConfig({ mode: "words", wordCount: 25 }); navigate("/"); }) },
      { id: "mode-w50", group: "Mode", label: "Words 50", icon: Keyboard, action: syncAndClose(() => { updateTestConfig({ mode: "words", wordCount: 50 }); navigate("/"); }) },
      { id: "mode-w100", group: "Mode", label: "Words 100", icon: Keyboard, action: syncAndClose(() => { updateTestConfig({ mode: "words", wordCount: 100 }); navigate("/"); }) },
      { id: "mode-quote", group: "Mode", label: "Quote Mode", icon: Keyboard, action: syncAndClose(() => { updateTestConfig({ mode: "quote" }); navigate("/"); }) },
      { id: "mode-zen", group: "Mode", label: "Zen Mode", icon: Keyboard, action: syncAndClose(() => { updateTestConfig({ mode: "zen" }); navigate("/"); }) },
    ];

    const toggles: CommandItem[] = [
      { id: "tog-punct", group: "Options", label: "Toggle Punctuation", hint: testConfig.options.punctuation ? "On" : "Off", icon: Sliders, action: syncAndClose(() => updateTestOptions({ punctuation: !testConfig.options.punctuation })) },
      { id: "tog-nums", group: "Options", label: "Toggle Numbers", hint: testConfig.options.numbers ? "On" : "Off", icon: Sliders, action: syncAndClose(() => updateTestOptions({ numbers: !testConfig.options.numbers })) },
      { id: "tog-blind", group: "Options", label: "Toggle Blind Mode", hint: testConfig.options.blindMode ? "On" : "Off", icon: Sliders, action: syncAndClose(() => updateTestOptions({ blindMode: !testConfig.options.blindMode })) },
      { id: "tog-tape", group: "Options", label: "Toggle Tape Mode", hint: testConfig.options.tapeMode ? "On" : "Off", icon: Sliders, action: syncAndClose(() => updateTestOptions({ tapeMode: !testConfig.options.tapeMode })) },
      { id: "tog-freedom", group: "Options", label: "Toggle Freedom Mode", hint: testConfig.options.freedomMode ? "On" : "Off", icon: Sliders, action: syncAndClose(() => updateTestOptions({ freedomMode: !testConfig.options.freedomMode })) },
      { id: "tog-focus", group: "Options", label: "Toggle Focus Mode", hint: focusMode ? "On" : "Off", icon: Sliders, action: syncAndClose(() => updateSettings({ focusMode: !focusMode })) },
    ];

    const carets: CommandItem[] = (["line", "block", "underline"] as CaretStyle[]).map((style) => ({
      id: `caret-${style}`,
      group: "Caret",
      label: `Caret: ${style}`,
      icon: Sliders,
      action: syncAndClose(() => updateSettings({ caretStyle: style })),
    }));

    const sounds: CommandItem[] = (["off", "click", "mechanical", "soft", "typewriter"] as SoundProfile[]).map((s) => ({
      id: `sound-${s}`,
      group: "Sound",
      label: `Sound: ${s}`,
      icon: Volume2,
      action: syncAndClose(() => updateSettings({ soundProfile: s })),
    }));

    const themes: CommandItem[] = THEMES.map((t) => ({
      id: `theme-${t.id}`,
      group: "Theme",
      label: `Theme: ${t.name}`,
      hint: t.isDark ? "Dark" : "Light",
      icon: Palette,
      action: syncAndClose(() => setTheme(t.id)),
    }));

    return [...nav, ...modes, ...toggles, ...carets, ...sounds, ...themes];
  }, [focusMode, navigate, onClose, saveSettingsToServer, setTheme, testConfig.options, updateSettings, updateTestConfig, updateTestOptions]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items.slice(0, 28);
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q) ||
        (item.hint?.toLowerCase().includes(q) ?? false),
    );
  }, [items, query]);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((prev) => (filtered.length > 0 ? (prev + 1) % filtered.length : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((prev) =>
          filtered.length > 0 ? (prev - 1 + filtered.length) % filtered.length : 0,
        );
      } else if (e.key === "Enter" && filtered[activeIndex]) {
        e.preventDefault();
        filtered[activeIndex].action();
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [activeIndex, filtered, onClose, open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 px-4 pt-[12vh] backdrop-blur-sm"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl"
      >
        <div className="flex items-center gap-3 border-b border-border px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-sub" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search themes, modes, options, pages..."
            aria-label="Search commands"
            className="w-full bg-transparent text-sm text-text placeholder:text-sub focus:outline-none"
          />
          <kbd className="rounded border border-border bg-bg px-1.5 py-0.5 font-mono text-[10px] text-sub">
            ESC
          </kbd>
        </div>

        <ul
          role="listbox"
          aria-label="Commands"
          className="max-h-80 overflow-y-auto p-2"
        >
          {filtered.length === 0 ? (
            <li className="px-3 py-8 text-center text-sm text-sub">
              No matching commands found.
            </li>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon;
              const selected = idx === activeIndex;
              return (
                <li key={item.id} role="option" aria-selected={selected}>
                  <button
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={item.action}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-sm transition-colors ${
                      selected ? "bg-bg text-accent" : "text-text hover:bg-surface-hover"
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4 shrink-0 text-sub" aria-hidden="true" />
                      <span>{item.label}</span>
                    </span>
                    <span className="text-xs text-sub">
                      {item.hint ?? item.group}
                    </span>
                  </button>
                </li>
              );
            })
          )}
        </ul>
      </div>
    </div>
  );
}
