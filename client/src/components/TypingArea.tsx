import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent,
  type CompositionEvent,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { Check, RefreshCw, Sparkles } from "lucide-react";
import {
  getLiveMetrics,
  getWordCharStates,
  type EngineState,
} from "../engine";
import { useSettingsStore } from "../stores/settingsStore";

interface TypingAreaProps {
  state: EngineState;
  nowMs: number;
  onChar: (char: string) => void;
  onBackspace: () => void;
  onDeleteWord: () => void;
  onRestart: () => void;
  onFinishZen: () => void;
  onTypingFocusChange?: (focused: boolean) => void;
}

export function TypingArea({
  state,
  nowMs,
  onChar,
  onBackspace,
  onDeleteWord,
  onRestart,
  onFinishZen,
  onTypingFocusChange,
}: TypingAreaProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const wordsContainerRef = useRef<HTMLDivElement | null>(null);
  const activeWordRef = useRef<HTMLDivElement | null>(null);
  const activeCharRef = useRef<HTMLSpanElement | null>(null);
  const isComposingRef = useRef(false);
  const tabPressedRef = useRef(false);
  const tabTimerRef = useRef<number | null>(null);

  const [isFocused, setIsFocused] = useState(true);
  const [lineOffset, setLineOffset] = useState(0);
  const [tapeOffset, setTapeOffset] = useState(0);
  const [caretPos, setCaretPos] = useState<{ x: number; y: number; h: number; w: number; visible: boolean }>({
    x: 0,
    y: 0,
    h: 28,
    w: 2.5,
    visible: false,
  });

  const fontSize = useSettingsStore((s) => s.fontSize);
  const caretStyle = useSettingsStore((s) => s.caretStyle);
  const smoothCaret = useSettingsStore((s) => s.smoothCaret);
  const reducedMotion = useSettingsStore((s) => s.reducedMotion);
  const showLiveWpm = useSettingsStore((s) => s.showLiveWpm);
  const showProgressBar = useSettingsStore((s) => s.showProgressBar);

  const isTape = state.config.options.tapeMode;
  const isZen = state.config.mode === "zen";
  const isRunning = state.status === "running";
  const metrics = useMemo(() => getLiveMetrics(state, nowMs), [state, nowMs]);

  const progressPct = useMemo(() => {
    if (state.status === "idle") return 0;
    if (state.config.mode === "time") {
      return Math.min(100, (metrics.elapsedSeconds / state.config.timeDuration) * 100);
    }
    if (state.targetWords.length > 0) {
      return Math.min(100, (state.activeWordIndex / state.targetWords.length) * 100);
    }
    return 0;
  }, [metrics.elapsedSeconds, state.activeWordIndex, state.config.mode, state.config.timeDuration, state.status, state.targetWords.length]);

  const remainingSeconds = Math.max(
    0,
    Math.ceil(state.config.timeDuration - metrics.elapsedSeconds),
  );

  const focusInput = useCallback(() => {
    inputRef.current?.focus({ preventScroll: true });
    setIsFocused(true);
    onTypingFocusChange?.(true);
  }, [onTypingFocusChange]);

  // Auto-focus hidden input on mount & restart
  useEffect(() => {
    focusInput();
  }, [focusInput, state.targetWords, state.config.mode]);

  // Start typing by pressing any printable key when unfocused
  useEffect(() => {
    const onGlobalKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable ||
          target.closest("[role='dialog']"))
      ) {
        return;
      }

      if (e.key === "Tab") {
        tabPressedRef.current = true;
        if (tabTimerRef.current) window.clearTimeout(tabTimerRef.current);
        tabTimerRef.current = window.setTimeout(() => {
          tabPressedRef.current = false;
        }, 1200);
        return;
      }

      if (tabPressedRef.current && e.key === "Enter") {
        e.preventDefault();
        tabPressedRef.current = false;
        onRestart();
        return;
      }

      if (e.key === "Escape") {
        e.preventDefault();
        if (isZen && state.status === "running") {
          onFinishZen();
        } else {
          onRestart();
        }
        return;
      }

      if (e.key.length === 1 && !document.querySelector("[role='dialog']")) {
        focusInput();
        if (e.key === " ") e.preventDefault();
        onChar(e.key);
      }
    };

    window.addEventListener("keydown", onGlobalKey);
    return () => {
      window.removeEventListener("keydown", onGlobalKey);
      if (tabTimerRef.current) window.clearTimeout(tabTimerRef.current);
    };
  }, [focusInput, isZen, onChar, onFinishZen, onRestart, state.status]);

  // Measure caret position and vertical/horizontal scrolling
  useLayoutEffect(() => {
    const container = wordsContainerRef.current;
    const activeWord = activeWordRef.current;
    if (!container || !activeWord) {
      setCaretPos((prev) => ({ ...prev, visible: false }));
      return;
    }

    const activeTyped = state.typedWords[state.activeWordIndex] ?? "";
    const charEl = activeCharRef.current;
    const containerRect = container.getBoundingClientRect();
    const wordRect = activeWord.getBoundingClientRect();

    let x = 0;
    let y = 0;
    let h = Math.round(fontSize * 1.25);
    let w = Math.max(12, Math.round(fontSize * 0.58));

    if (charEl) {
      const charRect = charEl.getBoundingClientRect();
      // Place caret after the char when typed past end, else before target char
      const atEnd =
        isZen || activeTyped.length >= (state.targetWords[state.activeWordIndex]?.length ?? 0);
      x = (atEnd ? charRect.right : charRect.left) - containerRect.left;
      y = charRect.top - containerRect.top;
      h = charRect.height || h;
      w = charRect.width || w;
    } else {
      x = wordRect.left - containerRect.left;
      y = wordRect.top - containerRect.top;
      h = wordRect.height || h;
    }

    if (isTape) {
      const centerX = container.parentElement ? container.parentElement.clientWidth / 2 : 300;
      setTapeOffset(centerX - x);
      setLineOffset(0);
    } else {
      const lineHeight = fontSize * 1.75;
      const lineIndex = Math.max(0, Math.floor(y / lineHeight));
      // Keep active line on the second row once user wraps past row 1
      const nextOffset = lineIndex >= 2 ? (lineIndex - 1) * lineHeight : 0;
      setLineOffset(nextOffset);
      setTapeOffset(0);
    }

    setCaretPos({ x, y, h, w, visible: true });
  }, [
    state.activeWordIndex,
    state.typedWords,
    state.targetWords,
    fontSize,
    isTape,
    isZen,
    state.status,
  ]);

  const handleInputKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (isComposingRef.current || e.nativeEvent.isComposing) return;

    if (e.key === "Tab") {
      e.preventDefault();
      tabPressedRef.current = true;
      if (tabTimerRef.current) window.clearTimeout(tabTimerRef.current);
      tabTimerRef.current = window.setTimeout(() => {
        tabPressedRef.current = false;
      }, 1200);
      return;
    }

    if (tabPressedRef.current && e.key === "Enter") {
      e.preventDefault();
      tabPressedRef.current = false;
      onRestart();
      return;
    }

    if (e.key === "Escape") {
      e.preventDefault();
      if (isZen && state.status === "running") {
        onFinishZen();
      } else {
        onRestart();
      }
      return;
    }

    if (e.key === "Backspace") {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey || e.altKey) {
        onDeleteWord();
      } else {
        onBackspace();
      }
      return;
    }

    if (e.key === " ") {
      e.preventDefault();
      onChar(" ");
      return;
    }

    if (e.key === "Enter") {
      e.preventDefault();
      if (isZen && state.status === "running") {
        onFinishZen();
      }
      return;
    }

    if (e.metaKey || e.ctrlKey || e.altKey) return;

    if (e.key.length === 1) {
      e.preventDefault();
      onChar(e.key);
    }
  };

  // Fallback for mobile virtual keyboards / IME committed text
  const handleInputChange = (e: FormEvent<HTMLInputElement>) => {
    if (isComposingRef.current) return;
    const el = e.currentTarget;
    const value = el.value;
    if (!value) return;
    for (const ch of value) {
      onChar(ch);
    }
    el.value = "";
  };

  const handleCompositionStart = () => {
    isComposingRef.current = true;
  };

  const handleCompositionEnd = (e: CompositionEvent<HTMLInputElement>) => {
    isComposingRef.current = false;
    const text = e.data;
    if (text) {
      for (const ch of text) {
        onChar(ch);
      }
    }
    if (inputRef.current) inputRef.current.value = "";
  };

  const handlePaste = (e: ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
  };

  // Determine words to render (keep window bounded for smooth performance even in long tests)
  const renderWords = useMemo(() => {
    if (isZen) {
      return state.typedWords.map((typed, idx) => ({
        index: idx,
        target: typed,
        typed,
      }));
    }
    const start = isTape ? Math.max(0, state.activeWordIndex - 8) : 0;
    const end = isTape
      ? Math.min(state.targetWords.length, state.activeWordIndex + 22)
      : Math.min(state.targetWords.length, Math.max(85, state.activeWordIndex + 65));

    const out: { index: number; target: string; typed: string }[] = [];
    for (let i = start; i < end; i++) {
      out.push({
        index: i,
        target: state.targetWords[i],
        typed: state.typedWords[i] ?? "",
      });
    }
    return out;
  }, [isTape, isZen, state.activeWordIndex, state.targetWords, state.typedWords]);

  const caretTransition =
    smoothCaret && !reducedMotion
      ? "transform 85ms cubic-bezier(0.22, 1, 0.36, 1), height 85ms ease, width 85ms ease"
      : "none";

  const lineHeightPx = Math.round(fontSize * 1.75);

  return (
    <section
      className="relative mx-auto w-full max-w-5xl select-none"
      aria-label="Typing test area"
      onClick={focusInput}
    >
      {/* Hidden input handles desktop, mobile virtual keyboards, IME, and paste blocking */}
      <input
        ref={inputRef}
        type="text"
        inputMode="text"
        autoCapitalize="off"
        autoCorrect="off"
        autoComplete="off"
        spellCheck={false}
        aria-label="Typing input"
        onKeyDown={handleInputKeyDown}
        onInput={handleInputChange}
        onCompositionStart={handleCompositionStart}
        onCompositionEnd={handleCompositionEnd}
        onPaste={handlePaste}
        onFocus={() => {
          setIsFocused(true);
          onTypingFocusChange?.(true);
        }}
        onBlur={() => {
          setIsFocused(false);
          onTypingFocusChange?.(false);
        }}
        className="pointer-events-none fixed left-0 top-0 h-px w-px opacity-0"
      />

      {/* Live status row */}
      <div className="mb-4 flex min-h-[2rem] items-end justify-between gap-4 px-1">
        <div className="flex items-baseline gap-5 font-mono text-2xl font-semibold text-accent">
          {state.config.mode === "time" && (
            <span aria-live="polite" aria-label="Time remaining">
              {state.status === "idle" ? state.config.timeDuration : remainingSeconds}
            </span>
          )}
          {state.config.mode !== "time" && !isZen && (
            <span aria-live="polite" aria-label="Words progress">
              {state.activeWordIndex}/{state.targetWords.length}
            </span>
          )}
          {isZen && (
            <span className="inline-flex items-center gap-1.5 text-base font-medium text-accent">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>zen mode</span>
            </span>
          )}

          {showLiveWpm && isRunning && (
            <span className="text-lg font-medium text-sub">
              {metrics.wpm} <span className="text-xs uppercase">wpm</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {state.config.options.difficulty !== "normal" && (
            <span className="rounded-md border border-border bg-surface px-2 py-0.5 text-xs font-medium capitalize text-accent">
              {state.config.options.difficulty}
            </span>
          )}
          {state.config.options.blindMode && (
            <span className="rounded-md border border-border bg-surface px-2 py-0.5 text-xs font-medium text-sub">
              blind
            </span>
          )}
          {state.config.options.stopOnError !== "off" && (
            <span className="rounded-md border border-border bg-surface px-2 py-0.5 text-xs font-medium text-sub">
              stop: {state.config.options.stopOnError}
            </span>
          )}
          {state.quoteAuthor && (
            <span className="hidden text-xs italic text-sub sm:inline">
              — {state.quoteAuthor}
            </span>
          )}
        </div>
      </div>

      {/* Live progress bar */}
      {showProgressBar && !isZen && (
        <div
          className="mb-5 h-1 w-full overflow-hidden rounded-full bg-surface"
          role="progressbar"
          aria-valuenow={Math.round(progressPct)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Test progress"
        >
          <div
            className="h-full rounded-full bg-accent transition-[width] duration-150 ease-linear"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      )}

      {/* Words viewport */}
      <div
        className={`relative overflow-hidden rounded-2xl px-2 py-2 transition-[filter,opacity] duration-200 ${
          !isFocused ? "opacity-55 blur-[2px]" : "opacity-100"
        }`}
        style={{
          height: isTape ? `${lineHeightPx + 18}px` : `${lineHeightPx * 3 + 18}px`,
        }}
      >
        <div
          ref={wordsContainerRef}
          className={`relative font-mono tracking-normal transition-transform duration-150 ease-out ${
            isTape ? "flex flex-nowrap items-center whitespace-nowrap" : "flex flex-wrap content-start"
          }`}
          style={{
            fontSize: `${fontSize}px`,
            lineHeight: `${lineHeightPx}px`,
            gap: `0 ${Math.round(fontSize * 0.45)}px`,
            transform: isTape
              ? `translate3d(${tapeOffset}px, 0, 0)`
              : `translate3d(0, -${lineOffset}px, 0)`,
          }}
        >
          {/* Caret */}
          {caretPos.visible && isFocused && (
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute left-0 top-0 z-10 rounded-sm bg-caret ${
                state.status === "idle" && !reducedMotion ? "animate-caret-blink" : ""
              }`}
              style={{
                transition: caretTransition,
                transform:
                  caretStyle === "underline"
                    ? `translate3d(${caretPos.x}px, ${caretPos.y + caretPos.h - 3}px, 0)`
                    : `translate3d(${caretPos.x}px, ${caretPos.y + 3}px, 0)`,
                width:
                  caretStyle === "line" ? "2.5px" : `${caretPos.w}px`,
                height:
                  caretStyle === "underline"
                    ? "3px"
                    : `${Math.max(12, caretPos.h - 6)}px`,
                opacity: caretStyle === "block" ? 0.38 : 1,
              }}
            />
          )}

          {isZen && renderWords.length === 1 && renderWords[0].typed === "" && (
            <span className="pointer-events-none text-sub/60">
              Start typing freely... press Esc or Finish when done
            </span>
          )}

          {renderWords.map(({ index, target, typed }) => {
            const isActive = index === state.activeWordIndex;
            const isCompleted = index < state.activeWordIndex;
            const hasCompletedError =
              !isZen && isCompleted && !state.config.options.blindMode && typed !== target;

            const chars = isZen
              ? typed.split("").map((ch) => ({ char: ch, state: "correct" as const }))
              : getWordCharStates(target, typed, {
                  isCompleted,
                  blindMode: state.config.options.blindMode,
                });

            const caretCharIdx =
              chars.length === 0
                ? -1
                : isZen
                  ? chars.length - 1
                  : typed.length >= target.length
                    ? chars.length - 1
                    : typed.length;

            return (
              <div
                key={index}
                ref={isActive ? activeWordRef : undefined}
                className={`relative inline-flex whitespace-nowrap ${
                  hasCompletedError ? "underline decoration-error/80 decoration-2 underline-offset-4" : ""
                }`}
              >
                {chars.map((item, charIdx) => {
                  const colorClass =
                    item.state === "correct"
                      ? "text-text"
                      : item.state === "incorrect"
                        ? "text-error"
                        : item.state === "extra"
                          ? "text-error-extra"
                          : item.state === "missed"
                            ? "text-error/65 underline decoration-dotted decoration-1"
                            : "text-sub";

                  return (
                    <span
                      key={charIdx}
                      ref={isActive && charIdx === caretCharIdx ? activeCharRef : undefined}
                      className={colorClass}
                    >
                      {item.char}
                    </span>
                  );
                })}
              </div>
            );
          })}
        </div>

        {/* Unfocused overlay prompt */}
        {!isFocused && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span className="rounded-xl border border-border bg-surface/95 px-4 py-2 text-sm font-medium text-text shadow-lg">
              Click or press any key to resume focus
            </span>
          </div>
        )}
      </div>

      {/* Action buttons and keyboard shortcut hints */}
      <div className="mt-7 flex flex-col items-center gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onRestart();
              focusInput();
            }}
            aria-label="Restart test"
            title="Restart test (Tab + Enter)"
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-4 py-2 text-sm font-medium text-sub transition-colors hover:border-sub-alt hover:text-text"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>Restart</span>
          </button>

          {isZen && state.status === "running" && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onFinishZen();
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-bg transition-colors hover:bg-accent-hover"
            >
              <Check className="h-4 w-4" aria-hidden="true" />
              <span>Finish</span>
            </button>
          )}
        </div>

        <p className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-sub">
          <span>
            <kbd className="rounded bg-surface px-1.5 py-0.5 font-mono text-[11px] text-text">tab</kbd>
            {" + "}
            <kbd className="rounded bg-surface px-1.5 py-0.5 font-mono text-[11px] text-text">enter</kbd>
            {" — restart"}
          </span>
          <span>
            <kbd className="rounded bg-surface px-1.5 py-0.5 font-mono text-[11px] text-text">esc</kbd>
            {isZen ? " — finish zen" : " — quick restart"}
          </span>
          <span>
            <kbd className="rounded bg-surface px-1.5 py-0.5 font-mono text-[11px] text-text">ctrl</kbd>
            {" + "}
            <kbd className="rounded bg-surface px-1.5 py-0.5 font-mono text-[11px] text-text">k</kbd>
            {" — commands"}
          </span>
        </p>
      </div>
    </section>
  );
}
