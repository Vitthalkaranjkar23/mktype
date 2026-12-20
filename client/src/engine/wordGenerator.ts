import { ENGLISH_WORDS, QUOTES } from "./wordLists";
import type { Quote, QuoteLength, TestConfig } from "./types";

export type Rng = () => number;

function defaultRng(): number {
  return Math.random();
}

function pick<T>(items: readonly T[], rng: Rng): T {
  const idx = Math.floor(rng() * items.length);
  return items[Math.min(idx, items.length - 1)];
}

function capitalize(word: string): string {
  if (!word) return word;
  return word.charAt(0).toUpperCase() + word.slice(1);
}

function generateNumberToken(rng: Rng): string {
  const roll = rng();
  if (roll < 0.35) return String(Math.floor(rng() * 90) + 10);
  if (roll < 0.65) return String(Math.floor(rng() * 900) + 100);
  if (roll < 0.85) return String(Math.floor(rng() * 80) + 1950);
  return `${Math.floor(rng() * 90) + 10}.${Math.floor(rng() * 9) + 1}`;
}

export interface GeneratedTestText {
  words: string[];
  quote: Quote | null;
}

/**
 * Splits arbitrary text into clean non-empty words.
 */
export function normalizeCustomText(text: string): string[] {
  const normalized = text
    .replace(/\r\n/g, " ")
    .replace(/[\n\t]+/g, " ")
    .trim();
  if (!normalized) {
    return ["Start", "typing", "your", "custom", "passage", "here."];
  }
  return normalized.split(/\s+/).filter(Boolean);
}

/**
 * Applies optional punctuation and numeric tokens to a generated word list.
 */
export function decorateWords(
  baseWords: string[],
  options: { punctuation: boolean; numbers: boolean },
  rng: Rng = defaultRng,
): string[] {
  if (!options.punctuation && !options.numbers) {
    return baseWords;
  }

  const out: string[] = [];
  let startSentence = options.punctuation;

  for (let i = 0; i < baseWords.length; i++) {
    let word = baseWords[i];

    // Insert numeric token occasionally (~12% chance) when numbers enabled, avoiding first word
    if (options.numbers && i > 0 && rng() < 0.14) {
      word = generateNumberToken(rng);
      startSentence = false;
    }

    if (options.punctuation) {
      if (startSentence) {
        word = capitalize(word);
        startSentence = false;
      }

      const isLast = i === baseWords.length - 1;
      if (isLast) {
        if (!/[.!?]$/.test(word)) {
          word = `${word}.`;
        }
      } else {
        const roll = rng();
        if (roll < 0.08 && i > 1) {
          word = `${word},`;
        } else if (roll < 0.12 && i > 2) {
          word = `${word}.`;
          startSentence = true;
        } else if (roll < 0.14 && i > 2) {
          word = `${word}?`;
          startSentence = true;
        } else if (roll < 0.155 && i > 2) {
          word = `${word}!`;
          startSentence = true;
        } else if (roll < 0.175 && i > 2) {
          word = `${word};`;
        } else if (roll < 0.19 && i > 2) {
          word = `${word}:`;
        } else if (roll < 0.21 && !/^\d/.test(word)) {
          word = `"${word}"`;
        } else if (roll < 0.23 && !/^\d/.test(word) && i + 1 < baseWords.length) {
          word = `${word}-${baseWords[i + 1]}`;
          i += 1;
        }
      }
    }

    out.push(word);
  }

  return out;
}

export function pickQuote(length: QuoteLength, rng: Rng = defaultRng, excludeId?: string): Quote {
  const pool = QUOTES.filter((q) => q.length === length);
  const candidates = pool.length > 1 && excludeId ? pool.filter((q) => q.id !== excludeId) : pool;
  return pick(candidates.length > 0 ? candidates : QUOTES, rng);
}

export function generateRandomWords(
  count: number,
  options: { punctuation: boolean; numbers: boolean },
  rng: Rng = defaultRng,
): string[] {
  const safeCount = Math.max(1, Math.min(500, Math.floor(count)));
  const raw: string[] = [];
  let prev = "";

  for (let i = 0; i < safeCount; i++) {
    let candidate = pick(ENGLISH_WORDS, rng);
    let guard = 0;
    while (candidate === prev && guard < 5) {
      candidate = pick(ENGLISH_WORDS, rng);
      guard++;
    }
    raw.push(candidate);
    prev = candidate;
  }

  return decorateWords(raw, options, rng);
}

/**
 * Generates words and optional quote metadata for a given TestConfig.
 */
export function generateTestText(
  config: TestConfig,
  rng: Rng = defaultRng,
  excludeQuoteId?: string,
): GeneratedTestText {
  switch (config.mode) {
    case "quote": {
      const quote = pickQuote(config.quoteLength, rng, excludeQuoteId);
      return {
        words: quote.text.split(/\s+/).filter(Boolean),
        quote,
      };
    }
    case "custom": {
      const words = normalizeCustomText(config.customText);
      return { words, quote: null };
    }
    case "zen": {
      return { words: [], quote: null };
    }
    case "words": {
      return {
        words: generateRandomWords(config.wordCount, config.options, rng),
        quote: null,
      };
    }
    case "time":
    default: {
      // Generous buffer so fast typists never run out of words even on 120s
      const initialCount = config.timeDuration >= 120 ? 220 : config.timeDuration >= 60 ? 130 : 80;
      return {
        words: generateRandomWords(initialCount, config.options, rng),
        quote: null,
      };
    }
  }
}

/**
 * Produces additional words for extending time-mode tests when the user nears the end.
 */
export function extendWords(
  count: number,
  options: { punctuation: boolean; numbers: boolean },
  rng: Rng = defaultRng,
): string[] {
  return generateRandomWords(count, options, rng);
}
