import { describe, expect, it } from "vitest";
import { DEFAULT_TEST_CONFIG } from "./types";
import { decorateWords, generateRandomWords, generateTestText, normalizeCustomText, pickQuote } from "./wordGenerator";

function createSeededRng(seed = 42) {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

describe("wordGenerator", () => {
  it("generates exact requested word count for words mode", () => {
    const rng = createSeededRng(123);
    const { words, quote } = generateTestText(
      { ...DEFAULT_TEST_CONFIG, mode: "words", wordCount: 25 },
      rng,
    );
    expect(words).toHaveLength(25);
    expect(quote).toBeNull();
  });

  it("injects punctuation when punctuation option is enabled", () => {
    const rng = createSeededRng(7);
    const words = decorateWords(
      Array.from({ length: 40 }, () => "steady"),
      { punctuation: true, numbers: false },
      rng,
    );
    expect(words[0][0]).toBe("S"); // Capitalized sentence start
    expect(words.some((w) => /[.,?!;:"-]/.test(w))).toBe(true);
    expect(/[.!?]$/.test(words[words.length - 1])).toBe(true);
  });

  it("injects numeric tokens when numbers option is enabled", () => {
    const rng = createSeededRng(99);
    const words = generateRandomWords(80, { punctuation: false, numbers: true }, rng);
    expect(words.some((w) => /\d/.test(w))).toBe(true);
  });

  it("picks quotes by requested length category", () => {
    const rng = createSeededRng(5);
    const shortQ = pickQuote("short", rng);
    const longQ = pickQuote("long", rng);
    expect(shortQ.length).toBe("short");
    expect(longQ.length).toBe("long");
    expect(longQ.text.length).toBeGreaterThan(shortQ.text.length);
  });

  it("normalizes custom text cleanly", () => {
    expect(normalizeCustomText("  one\n\ntwo\tthree  ")).toEqual(["one", "two", "three"]);
    expect(normalizeCustomText("   ").length).toBeGreaterThan(0);
  });
});
