import { Router } from "express";
import type { DbClient } from "../lib/prisma";
import { updateSettingsSchema } from "../lib/validation";
import { requireAuth, type AuthenticatedRequest } from "../middleware/auth";

export function createSettingsRouter(db: DbClient): Router {
  const router = Router();

  router.get("/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const record = await db.setting.findUnique({ where: { userId: req.userId! } });
      res.json({ settings: record ? record.data : null });
    } catch (err) {
      next(err);
    }
  });

  router.put("/", requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const { settings } = updateSettingsSchema.parse(req.body);
      const saved = await db.setting.upsert({
        where: { userId: req.userId! },
        create: { userId: req.userId!, data: settings },
        update: { data: settings },
      });
      res.json({ settings: saved.data });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
