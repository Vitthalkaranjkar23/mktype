import { Router } from "express";
import type { DbClient } from "../lib/prisma";
import { leaderboardQuerySchema } from "../lib/validation";

export function createLeaderboardRouter(db: DbClient): Router {
  const router = Router();

  router.get("/", async (req, res, next) => {
    try {
      const { mode, duration, period } = leaderboardQuerySchema.parse(req.query);

      let since: Date | undefined;
      const now = Date.now();
      if (period === "daily") {
        since = new Date(now - 24 * 60 * 60 * 1000);
      } else if (period === "weekly") {
        since = new Date(now - 7 * 24 * 60 * 60 * 1000);
      }

      const rows = await db.result.findMany({
        where: {
          mode,
          duration,
          ...(since ? { createdAt: { gte: since } } : {}),
        },
        orderBy: { wpm: "desc" },
        take: 250,
        include: { user: { select: { username: true } } },
      });

      // Keep best entry per user (username only, never expose emails or IDs)
      const bestByUser = new Map<string, typeof rows[number]>();
      for (const row of rows) {
        const username = row.user?.username;
        if (!username) continue;
        const prev = bestByUser.get(username);
        if (!prev || row.wpm > prev.wpm || (row.wpm === prev.wpm && row.accuracy > prev.accuracy)) {
          bestByUser.set(username, row);
        }
      }

      const entries = Array.from(bestByUser.values())
        .sort((a, b) => b.wpm - a.wpm || b.accuracy - a.accuracy)
        .slice(0, 50)
        .map((row, idx) => ({
          rank: idx + 1,
          username: row.user!.username,
          wpm: row.wpm,
          rawWpm: row.rawWpm,
          accuracy: row.accuracy,
          consistency: row.consistency,
          createdAt: row.createdAt.toISOString(),
        }));

      res.json({ mode, duration, period, entries });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
