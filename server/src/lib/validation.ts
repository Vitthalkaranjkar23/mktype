import { z } from "zod";

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters long.")
  .max(128, "Password must be at most 128 characters long.")
  .regex(/[a-z]/, "Password must contain at least one lowercase letter.")
  .regex(/[A-Z]/, "Password must contain at least one uppercase letter.")
  .regex(/\d/, "Password must contain at least one number.");

export const usernameSchema = z
  .string()
  .trim()
  .min(3, "Username must be at least 3 characters.")
  .max(24, "Username must be at most 24 characters.")
  .regex(/^[a-zA-Z0-9_-]+$/, "Username may only contain letters, numbers, underscores, and hyphens.");

export const registerSchema = z.object({
  username: usernameSchema,
  email: z.string().trim().toLowerCase().email("Invalid email address.").max(254),
  password: passwordSchema,
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Invalid email address."),
  password: z.string().min(1, "Password is required.").max(128),
});

export const googleLoginSchema = z.object({
  idToken: z.string().min(10, "Google ID token is required."),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email("Invalid email address."),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(16, "Reset token is required.").max(256),
  password: passwordSchema,
});

export const updateUsernameSchema = z.object({
  username: usernameSchema,
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().max(128).optional().default(""),
  newPassword: passwordSchema,
});

export const samplePointSchema = z.object({
  second: z.number().int().min(1).max(3600),
  wpm: z.number().min(0).max(400),
  rawWpm: z.number().min(0).max(450),
  errors: z.number().int().min(0).max(500),
});

export const keyAggregateSchema = z.object({
  key: z.string().min(1).max(5),
  presses: z.number().int().min(0).max(10000),
  errors: z.number().int().min(0).max(10000),
  errorRate: z.number().min(0).max(100),
  avgLatencyMs: z.number().min(0).max(10000),
});

export const createResultSchema = z.object({
  mode: z.enum(["time", "words", "quote", "zen", "custom"]),
  duration: z.number().int().min(1).max(3600),
  wpm: z.number().int().min(0).max(350),
  rawWpm: z.number().int().min(0).max(400),
  accuracy: z.number().min(0).max(100),
  consistency: z.number().min(0).max(100),
  charsCorrect: z.number().int().min(0).max(50000),
  charsIncorrect: z.number().int().min(0).max(50000),
  charsExtra: z.number().int().min(0).max(50000),
  charsMissed: z.number().int().min(0).max(50000),
  punctuation: z.boolean().default(false),
  numbers: z.boolean().default(false),
  difficulty: z.enum(["normal", "expert", "master"]).default("normal"),
  quoteAuthor: z.string().max(120).optional(),
  samples: z.array(samplePointSchema).max(600).default([]),
  keyTimings: z.array(keyAggregateSchema).max(80).default([]),
});

export type CreateResultInput = z.infer<typeof createResultSchema>;

export interface PlausibilityCheckResult {
  valid: boolean;
  reason?: string;
}

/**
 * Re-validates typing test metrics server-side to reject impossible or spoofed submissions.
 */
export function validateResultPlausibility(input: CreateResultInput): PlausibilityCheckResult {
  if (input.wpm > 350) {
    return { valid: false, reason: "WPM exceeds human plausibility limit (350)." };
  }
  if (input.rawWpm > 400) {
    return { valid: false, reason: "Raw WPM exceeds plausibility limit (400)." };
  }
  if (input.rawWpm + 2 < input.wpm) {
    return { valid: false, reason: "Raw WPM cannot be lower than net WPM." };
  }

  const totalChars =
    input.charsCorrect + input.charsIncorrect + input.charsExtra + input.charsMissed;
  if (totalChars === 0 && (input.wpm > 0 || input.rawWpm > 0)) {
    return { valid: false, reason: "Non-zero WPM requires non-zero character counts." };
  }

  // Verify character count consistency in time mode
  if (input.mode === "time") {
    const minutes = input.duration / 60;
    const expectedWpm = minutes > 0 ? input.charsCorrect / 5 / minutes : 0;
    if (Math.abs(expectedWpm - input.wpm) > 8) {
      return {
        valid: false,
        reason: "Reported WPM is inconsistent with correct characters and test duration.",
      };
    }

    const totalTyped = input.charsCorrect + input.charsIncorrect + input.charsExtra;
    const maxPlausibleRaw = minutes > 0 ? (totalTyped / 5 / minutes) + 35 : 0;
    if (input.rawWpm > maxPlausibleRaw && input.rawWpm > 40) {
      return {
        valid: false,
        reason: "Reported raw WPM is inconsistent with typed characters and duration.",
      };
    }
  }

  // Check if accuracy is wildly inconsistent with error counts when errors exist
  const totalTyped = input.charsCorrect + input.charsIncorrect + input.charsExtra;
  if (totalTyped >= 10 && input.charsIncorrect > 0 && input.accuracy === 100) {
    return {
      valid: false,
      reason: "Accuracy cannot be 100% when incorrect characters were recorded.",
    };
  }

  // Reject impossible sample spikes
  for (const sample of input.samples) {
    if (sample.wpm > 400 || sample.rawWpm > 450) {
      return { valid: false, reason: "Sample point contains implausible WPM." };
    }
  }

  return { valid: true };
}

export const resultsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
  mode: z.enum(["time", "words", "quote", "zen", "custom"]).optional(),
  duration: z.coerce.number().int().min(1).max(3600).optional(),
  sortBy: z.enum(["createdAt", "wpm", "accuracy"]).default("createdAt"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
});

export const leaderboardQuerySchema = z.object({
  mode: z.enum(["time", "words"]).default("time"),
  duration: z.coerce.number().int().min(1).max(120).default(60),
  period: z.enum(["daily", "weekly", "all"]).default("all"),
});

export const updateSettingsSchema = z.object({
  settings: z.record(z.string(), z.unknown()),
});
