import bcrypt from "bcryptjs";
import { Router, type Response } from "express";
import type { DbClient, UserRecord } from "../lib/prisma";
import type { GoogleVerifier } from "../lib/google";
import type { Mailer } from "../lib/mailer";
import { env } from "../lib/env";
import {
  clearAuthCookies,
  generateOpaqueToken,
  hashToken,
  REFRESH_COOKIE_NAME,
  REFRESH_TOKEN_TTL_MS,
  setAuthCookies,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from "../lib/tokens";
import {
  changePasswordSchema,
  forgotPasswordSchema,
  googleLoginSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  updateUsernameSchema,
} from "../lib/validation";
import { requireAuth, type AuthenticatedRequest } from "../middleware/auth";
import { AppError } from "../middleware/errorHandler";

const BCRYPT_COST = 12;
const RESET_TOKEN_TTL_MS = 60 * 60 * 1000; // 1 hour

function toPublicUser(user: UserRecord) {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    hasPassword: Boolean(user.passwordHash),
    googleLinked: Boolean(user.googleId),
    createdAt: user.createdAt.toISOString(),
  };
}

async function issueSession(db: DbClient, res: Response, user: UserRecord): Promise<void> {
  const jti = generateOpaqueToken(16);
  const accessToken = signAccessToken(user.id, user.username);
  const refreshToken = signRefreshToken(user.id, jti);
  const tokenHash = hashToken(refreshToken);

  await db.refreshToken.create({
    data: {
      tokenHash,
      userId: user.id,
      expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
    },
  });

  setAuthCookies(res, accessToken, refreshToken);
}

async function buildUniqueUsername(db: DbClient, seed: string): Promise<string> {
  const cleaned = seed
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "")
    .slice(0, 18);
  const base = cleaned.length >= 3 ? cleaned : "typist";

  let candidate = base;
  for (let i = 0; i < 8; i++) {
    const existing = await db.user.findUnique({ where: { username: candidate } });
    if (!existing) return candidate;
    candidate = `${base.slice(0, 17)}_${Math.floor(100 + Math.random() * 900)}`;
  }
  return `${base.slice(0, 14)}_${generateOpaqueToken(3)}`;
}

export function createAuthRouter(
  db: DbClient,
  googleVerifier: GoogleVerifier,
  mailer: Mailer,
): Router {
  const router = Router();

  router.post("/register", async (req, res, next) => {
    try {
      const data = registerSchema.parse(req.body);
      const existing = await db.user.findFirst({
        where: { OR: [{ email: data.email }, { username: data.username }] },
      });
      if (existing) {
        const message =
          existing.email === data.email
            ? "An account with this email already exists."
            : "This username is already taken.";
        throw new AppError(409, message, "CONFLICT");
      }

      const passwordHash = await bcrypt.hash(data.password, BCRYPT_COST);
      const user = await db.user.create({
        data: {
          username: data.username,
          email: data.email,
          passwordHash,
        },
      });

      await issueSession(db, res, user);
      res.status(201).json({ user: toPublicUser(user) });
    } catch (err) {
      next(err);
    }
  });

  router.post("/login", async (req, res, next) => {
    try {
      const data = loginSchema.parse(req.body);
      const user = await db.user.findUnique({ where: { email: data.email } });
      if (!user || !user.passwordHash) {
        throw new AppError(401, "Invalid email or password.", "INVALID_CREDENTIALS");
      }

      const ok = await bcrypt.compare(data.password, user.passwordHash);
      if (!ok) {
        throw new AppError(401, "Invalid email or password.", "INVALID_CREDENTIALS");
      }

      await issueSession(db, res, user);
      res.json({ user: toPublicUser(user) });
    } catch (err) {
      next(err);
    }
  });

  router.post("/google", async (req, res, next) => {
    try {
      const { idToken } = googleLoginSchema.parse(req.body);
      let profile;
      try {
        profile = await googleVerifier.verifyIdToken(idToken);
      } catch (err) {
        throw new AppError(
          401,
          err instanceof Error ? err.message : "Invalid Google ID token.",
          "GOOGLE_AUTH_FAILED",
        );
      }

      let user = await db.user.findUnique({ where: { googleId: profile.googleId } });
      if (!user) {
        const byEmail = await db.user.findUnique({ where: { email: profile.email } });
        if (byEmail) {
          // Link Google account to existing matching email account
          user = await db.user.update({
            where: { id: byEmail.id },
            data: { googleId: profile.googleId },
          });
        } else {
          const seed = profile.name || profile.email.split("@")[0] || "typist";
          const username = await buildUniqueUsername(db, seed);
          user = await db.user.create({
            data: {
              username,
              email: profile.email,
              googleId: profile.googleId,
            },
          });
        }
      }

      await issueSession(db, res, user);
      res.json({ user: toPublicUser(user) });
    } catch (err) {
      next(err);
    }
  });

  router.post("/refresh", async (req, res, next) => {
    try {
      const rawToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
      if (!rawToken) {
        clearAuthCookies(res);
        throw new AppError(401, "Refresh token missing.", "REFRESH_MISSING");
      }

      const payload = verifyRefreshToken(rawToken);
      if (!payload) {
        clearAuthCookies(res);
        throw new AppError(401, "Invalid refresh token.", "REFRESH_INVALID");
      }

      const tokenHash = hashToken(rawToken);
      const stored = await db.refreshToken.findUnique({ where: { tokenHash } });
      if (!stored) {
        clearAuthCookies(res);
        throw new AppError(401, "Refresh session not found.", "REFRESH_INVALID");
      }

      // Reuse detection: if token was already revoked, revoke all sessions for that user
      if (stored.revokedAt) {
        await db.refreshToken.updateMany({
          where: { userId: stored.userId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
        clearAuthCookies(res);
        throw new AppError(401, "Refresh token has been revoked.", "REFRESH_REUSED");
      }

      if (stored.expiresAt.getTime() < Date.now()) {
        await db.refreshToken.update({
          where: { tokenHash },
          data: { revokedAt: new Date() },
        });
        clearAuthCookies(res);
        throw new AppError(401, "Refresh token expired.", "REFRESH_EXPIRED");
      }

      const user = await db.user.findUnique({ where: { id: stored.userId } });
      if (!user) {
        clearAuthCookies(res);
        throw new AppError(401, "User no longer exists.", "USER_NOT_FOUND");
      }

      // Rotate refresh token
      const newJti = generateOpaqueToken(16);
      const newAccessToken = signAccessToken(user.id, user.username);
      const newRefreshToken = signRefreshToken(user.id, newJti);
      const newTokenHash = hashToken(newRefreshToken);

      await db.refreshToken.update({
        where: { tokenHash },
        data: { revokedAt: new Date(), replacedByHash: newTokenHash },
      });

      await db.refreshToken.create({
        data: {
          tokenHash: newTokenHash,
          userId: user.id,
          expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
        },
      });

      setAuthCookies(res, newAccessToken, newRefreshToken);
      res.json({ user: toPublicUser(user) });
    } catch (err) {
      next(err);
    }
  });

  router.post("/logout", async (req, res, next) => {
    try {
      const rawToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
      if (rawToken) {
        const tokenHash = hashToken(rawToken);
        const stored = await db.refreshToken.findUnique({ where: { tokenHash } });
        if (stored && !stored.revokedAt) {
          await db.refreshToken.update({
            where: { tokenHash },
            data: { revokedAt: new Date() },
          });
        }
      }
      clearAuthCookies(res);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  });

  router.get("/me", requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = await db.user.findUnique({ where: { id: req.userId } });
      if (!user) {
        clearAuthCookies(res);
        throw new AppError(404, "User not found.", "USER_NOT_FOUND");
      }
      res.json({ user: toPublicUser(user) });
    } catch (err) {
      next(err);
    }
  });

  router.post("/forgot-password", async (req, res, next) => {
    try {
      const { email } = forgotPasswordSchema.parse(req.body);
      const user = await db.user.findUnique({ where: { email } });

      if (user) {
        // Invalidate previous reset tokens for this user
        await db.passwordResetToken.deleteMany({ where: { userId: user.id } });
        const rawToken = generateOpaqueToken(32);
        const tokenHash = hashToken(rawToken);
        await db.passwordResetToken.create({
          data: {
            tokenHash,
            userId: user.id,
            expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS),
          },
        });

        const resetUrl = `${env.PRIMARY_CLIENT_ORIGIN}/reset-password?token=${rawToken}`;
        await mailer.sendPasswordResetEmail(user.email, resetUrl);
      }

      // Always return generic success to prevent email enumeration
      res.json({
        message: "If an account exists for that email, a password reset link has been sent.",
      });
    } catch (err) {
      next(err);
    }
  });

  router.post("/reset-password", async (req, res, next) => {
    try {
      const { token, password } = resetPasswordSchema.parse(req.body);
      const tokenHash = hashToken(token);
      const record = await db.passwordResetToken.findUnique({ where: { tokenHash } });

      if (!record || record.usedAt || record.expiresAt.getTime() < Date.now()) {
        throw new AppError(400, "Invalid or expired password reset token.", "INVALID_RESET_TOKEN");
      }

      const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
      await db.user.update({
        where: { id: record.userId },
        data: { passwordHash },
      });
      await db.passwordResetToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      });
      // Revoke active refresh tokens after password reset
      await db.refreshToken.updateMany({
        where: { userId: record.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });

      clearAuthCookies(res);
      res.json({ message: "Password updated successfully." });
    } catch (err) {
      next(err);
    }
  });

  router.patch("/username", requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const { username } = updateUsernameSchema.parse(req.body);
      const existing = await db.user.findUnique({ where: { username } });
      if (existing && existing.id !== req.userId) {
        throw new AppError(409, "This username is already taken.", "CONFLICT");
      }

      const updated = await db.user.update({
        where: { id: req.userId! },
        data: { username },
      });
      res.json({ user: toPublicUser(updated) });
    } catch (err) {
      next(err);
    }
  });

  router.patch("/password", requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const { currentPassword, newPassword } = changePasswordSchema.parse(req.body);
      const user = await db.user.findUnique({ where: { id: req.userId } });
      if (!user) throw new AppError(404, "User not found.");

      if (user.passwordHash) {
        if (!currentPassword) {
          throw new AppError(400, "Current password is required.", "CURRENT_PASSWORD_REQUIRED");
        }
        const ok = await bcrypt.compare(currentPassword, user.passwordHash);
        if (!ok) {
          throw new AppError(401, "Current password is incorrect.", "INVALID_CREDENTIALS");
        }
      }

      const passwordHash = await bcrypt.hash(newPassword, BCRYPT_COST);
      await db.user.update({
        where: { id: user.id },
        data: { passwordHash },
      });
      res.json({ message: "Password updated successfully." });
    } catch (err) {
      next(err);
    }
  });

  router.delete("/account", requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      await db.user.delete({ where: { id: req.userId! } });
      clearAuthCookies(res);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  });

  return router;
}
