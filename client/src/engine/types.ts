export type TestMode = "time" | "words" | "quote" | "zen" | "custom";
export type TimeDuration = 15 | 30 | 60 | 120;
export type WordCount = 10 | 25 | 50 | 100;
export type QuoteLength = "short" | "medium" | "long";
export type Difficulty = "normal" | "expert" | "master";
export type StopOnError = "off" | "letter" | "word";
export type CharState = "pending" | "correct" | "incorrect" | "extra" | "missed";
export type CaretStyle = "line" | "block" | "underline";
export type TestStatus = "idle" | "running" | "finished" | "failed";

export interface TestOptions {
  punctuation: boolean;
  numbers: boolean;
  difficulty: Difficulty;
  stopOnError: StopOnError;
  backspace: boolean;
  blindMode: boolean;
  tapeMode: boolean;
  freedomMode: boolean;
}

export interface TestConfig {
  mode: TestMode;
  timeDuration: TimeDuration;
  wordCount: WordCount;
  quoteLength: QuoteLength;
  customText: string;
  options: TestOptions;
}

export interface Quote {
  id: string;
  text: string;
  author: string;
  length: QuoteLength;
}

export interface SamplePoint {
  second: number;
  wpm: number;
  rawWpm: number;
  errors: number;
}

export interface CharCounts {
  correct: number;
  incorrect: number;
  extra: number;
  missed: number;
  totalTyped: number;
}

export interface KeyTiming {
  expected: string;
  typed: string;
  correct: boolean;
  deltaMs: number;
}

export interface KeyAggregate {
  key: string;
  presses: number;
  errors: number;
  errorRate: number;
  avgLatencyMs: number;
}

export interface TestMetrics {
  wpm: number;
  rawWpm: number;
  accuracy: number;
  consistency: number;
  chars: CharCounts;
  elapsedMs: number;
  elapsedSeconds: number;
}

export interface CompletedTestResult {
  id: string;
  mode: TestMode;
  duration: number;
  wpm: number;
  rawWpm: number;
  accuracy: number;
  consistency: number;
  charsCorrect: number;
  charsIncorrect: number;
  charsExtra: number;
  charsMissed: number;
  punctuation: boolean;
  numbers: boolean;
  difficulty: Difficulty;
  samples: SamplePoint[];
  keyTimings: KeyAggregate[];
  createdAt: string;
  quoteAuthor?: string;
  failed?: boolean;
  failReason?: string;
}

export interface RenderedChar {
  char: string;
  state: CharState;
}

export interface EngineState {
  config: TestConfig;
  status: TestStatus;
  failReason: string | null;
  targetWords: string[];
  typedWords: string[];
  activeWordIndex: number;
  startedAtMs: number | null;
  finishedAtMs: number | null;
  lastKeyAtMs: number | null;
  totalKeystrokes: number;
  correctKeystrokes: number;
  errorKeystrokes: number;
  samples: SamplePoint[];
  lastSampleSecond: number;
  errorsSinceLastSample: number;
  keyTimings: KeyTiming[];
  quoteAuthor: string | null;
  quoteId: string | null;
  blockedOnLetter: boolean;
}

export const DEFAULT_TEST_OPTIONS: TestOptions = {
  punctuation: false,
  numbers: false,
  difficulty: "normal",
  stopOnError: "off",
  backspace: true,
  blindMode: false,
  tapeMode: false,
  freedomMode: false,
};

export const DEFAULT_TEST_CONFIG: TestConfig = {
  mode: "time",
  timeDuration: 30,
  wordCount: 25,
  quoteLength: "medium",
  customText: "",
  options: DEFAULT_TEST_OPTIONS,
};
