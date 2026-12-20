import { Router } from "express";
import type { DbClient, ResultRecord } from "../lib/prisma";
import {
  createResultSchema,
  resultsQuerySchema,
  validateResultPlausibility,
} from "../lib/validation";
import { requireAuth, type AuthenticatedRequest } from "../middleware/auth";
import { AppError } from "../middleware/errorHandler";

function serializeResult(r: ResultRecord) {
  return {
    id: r.id,
    mode: r.mode,
    duration: r.duration,
    wpm: r.wpm,
    rawWpm: r.rawWpm,
    accuracy: r.accuracy,
    consistency: r.consistency,
    charsCorrect: r.charsCorrect,
    charsIncorrect: r.charsIncorrect,
    charsExtra: r.charsExtra,
    charsMissed: r.charsMissed,
    punctuation: r.punctuation,
    numbers: r.numbers,
    difficulty: r.difficulty,
    quoteAuthor: r.quoteAuthor ?? undefined,
    samples: r.samples,
    keyTimings: r.keyTimings,
    createdAt: r.createdAt.toISOString(),
  };
}

function toDayKey(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function computeStreak(results: readonly ResultRecord[]): { currentStreak: number; longestStreak: number } {
  if (results.length === 0) return { currentStreak: 0, longestStreak: 0 };
  const days = Array.from(new Set(results.map((r) => toDayKey(r.createdAt)))).sort();
  let longest = 1;
  let run = 1;
  for (let i = 1; i < days.length; i++) {
    const prev = new Date(`${days[i - 1]}T00:00:00Z`).getTime();
    const curr = new Date(`${days[i]}T00:00:00Z`).getTime();
    const diff = Math.round((curr - prev) / 86_400_000);
    if (diff === 1) {
      run++;
      if (run > longest) longest = run;
    } else if (diff > 1) {
      run = 1;
    }
  }

  const daySet = new Set(days);
  const now = new Date();
  const todayKey = toDayKey(now);
  const yesterdayKey = toDayKey(new Date(now.getTime() - 86_400_000));
  let cursor: number | null = null;
  if (daySet.has(todayKey)) cursor = new Date(`${todayKey}T00:00:00Z`).getTime();
  else if (daySet.has(yesterdayKey)) cursor = new Date(`${yesterdayKey}T00:00:00Z`).getTime();

  let current = 0;
  while (cursor !== null && daySet.has(toDayKey(new Date(cursor)))) {
    current++;
    cursor -= 86_400_000;
  }

  return { currentStreak: current, longestStreak: longest };
}

export function createResultsRouter(db: DbClient): Router {
  const router = Router();

  router.post("/results", requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const input = createResultSchema.parse(req.body);
      const plausibility = validateResultPlausibility(input);
      if (!plausibility.valid) {
        throw new AppError(400, plausibility.reason || "Implausible result values.", "INVALID_RESULT");
      }

      const created = await db.result.create({
        data: {
          userId: req.userId!,
          mode: input.mode,
          duration: input.duration,
          wpm: input.wpm,
          rawWpm: input.rawWpm,
          accuracy: input.accuracy,
          consistency: input.consistency,
          charsCorrect: input.charsCorrect,
          charsIncorrect: input.charsIncorrect,
          charsExtra: input.charsExtra,
          charsMissed: input.charsMissed,
          punctuation: input.punctuation,
          numbers: input.numbers,
          difficulty: input.difficulty,
          quoteAuthor: input.quoteAuthor ?? null,
          samples: input.samples,
          keyTimings: input.keyTimings,
        },
      });

      res.status(201).json({ result: serializeResult(created) });
    } catch (err) {
      next(err);
    }
  });

  router.get("/results", requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const query = resultsQuerySchema.parse(req.query);
      const where = {
        userId: req.userId!,
        ...(query.mode ? { mode: query.mode } : {}),
        ...(query.duration ? { duration: query.duration } : {}),
      };

      const [rows, total] = await Promise.all([
        db.result.findMany({
          where,
          orderBy: { [query.sortBy]: query.sortOrder },
          skip: (query.page - 1) * query.pageSize,
          take: query.pageSize,
        }),
        db.result.count({ where }),
      ]);

      res.json({
        results: rows.map(serializeResult),
        total,
        page: query.page,
        pageSize: query.pageSize,
        totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
      });
    } catch (err) {
      next(err);
    }
  });

  router.get("/stats", requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const rows = await db.result.findMany({
        where: { userId: req.userId! },
        orderBy: { createdAt: "desc" },
        take: 1000,
      });

      const totalTests = rows.length;
      const avgWpm =
        totalTests > 0 ? Math.round(rows.reduce((s, r) => s + r.wpm, 0) / totalTests) : 0;
      const avgRawWpm =
        totalTests > 0 ? Math.round(rows.reduce((s, r) => s + r.rawWpm, 0) / totalTests) : 0;
      const avgAccuracy =
        totalTests > 0
          ? Math.round((rows.reduce((s, r) => s + r.accuracy, 0) / totalTests) * 10) / 10
          : 0;
      const avgConsistency =
        totalTests > 0
          ? Math.round((rows.reduce((s, r) => s + r.consistency, 0) / totalTests) * 10) / 10
          : 0;

      const bestMap = new Map<string, ResultRecord>();
      for (const r of rows) {
        if (r.mode === "zen" || r.mode === "custom") continue;
        const key = `${r.mode}:${r.duration}`;
        const prev = bestMap.get(key);
        if (!prev || r.wpm > prev.wpm || (r.wpm === prev.wpm && r.accuracy > prev.accuracy)) {
          bestMap.set(key, r);
        }
      }

      const personalBests = Array.from(bestMap.values()).map((r) => ({
        mode: r.mode,
        duration: r.duration,
        wpm: r.wpm,
        rawWpm: r.rawWpm,
        accuracy: r.accuracy,
        consistency: r.consistency,
        createdAt: r.createdAt.toISOString(),
      }));

      const { currentStreak, longestStreak } = computeStreak(rows);

      res.json({
        totalTests,
        avgWpm,
        avgRawWpm,
        avgAccuracy,
        avgConsistency,
        bestWpm: totalTests > 0 ? Math.max(...rows.map((r) => r.wpm)) : 0,
        currentStreak,
        longestStreak,
        personalBests,
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
