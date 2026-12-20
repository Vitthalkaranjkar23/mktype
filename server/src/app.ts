import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type Express } from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import pinoHttp from "pino-http";
import { env } from "./lib/env";
import { createGoogleVerifier, type GoogleVerifier } from "./lib/google";
import { logger } from "./lib/logger";
import { createMailer, type Mailer } from "./lib/mailer";
import { getPrismaClient, type DbClient } from "./lib/prisma";
import { csrfProtection } from "./middleware/csrf";
import { AppError, errorHandler } from "./middleware/errorHandler";
import { createAuthRouter } from "./routes/auth";
import { createLeaderboardRouter } from "./routes/leaderboard";
import { createResultsRouter } from "./routes/results";
import { createSettingsRouter } from "./routes/settings";

export interface AppDependencies {
  db?: DbClient;
  googleVerifier?: GoogleVerifier;
  mailer?: Mailer;
  disableRateLimit?: boolean;
}

export function createApp(deps: AppDependencies = {}): Express {
  const db = deps.db ?? (getPrismaClient() as unknown as DbClient);
  const googleVerifier = deps.googleVerifier ?? createGoogleVerifier();
  const mailer = deps.mailer ?? createMailer();

  const app = express();
  app.set("trust proxy", 1);

  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) {
          callback(null, true);
          return;
        }
        const normalized = origin.replace(/\/+$/, "");
        if (env.CLIENT_ORIGINS.includes(normalized)) {
          callback(null, true);
          return;
        }
        callback(new AppError(403, "Origin not allowed by CORS.", "CORS_DENIED"));
      },
      credentials: true,
      allowedHeaders: ["Content-Type", "X-Requested-With", "Authorization"],
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    }),
  );

  if (env.NODE_ENV !== "test") {
    app.use(pinoHttp({ logger }));
  }

  app.use(cookieParser());
  app.use(express.json({ limit: "256kb" }));

  // Rate limiters
  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => Boolean(deps.disableRateLimit || env.NODE_ENV === "test"),
    message: { error: "Too many requests, please slow down.", code: "RATE_LIMITED" },
  });

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => Boolean(deps.disableRateLimit || env.NODE_ENV === "test"),
    message: { error: "Too many auth attempts, please try again later.", code: "AUTH_RATE_LIMITED" },
  });

  app.get("/api/health", async (_req, res) => {
    try {
      if (db.$queryRaw) {
        await db.$queryRaw`SELECT 1`;
      }
      res.json({ status: "ok", service: "keyflow-api", timestamp: new Date().toISOString() });
    } catch {
      res.status(503).json({ status: "degraded", service: "keyflow-api" });
    }
  });

  app.use("/api", apiLimiter);
  app.use("/api", csrfProtection);

  app.use("/api/auth", authLimiter, createAuthRouter(db, googleVerifier, mailer));
  app.use("/api", createResultsRouter(db));
  app.use("/api/settings", createSettingsRouter(db));
  app.use("/api/leaderboard", createLeaderboardRouter(db));

  app.use((_req, _res, next) => {
    next(new AppError(404, "Route not found.", "NOT_FOUND"));
  });

  app.use(errorHandler);
  return app;
}
