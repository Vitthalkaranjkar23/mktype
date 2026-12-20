import type { NextFunction, Request, Response } from "express";
import { ACCESS_COOKIE_NAME, verifyAccessToken } from "../lib/tokens";
import { AppError } from "./errorHandler";

export interface AuthenticatedRequest extends Request {
  userId?: string;
  username?: string;
}

export function requireAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction): void {
  const token = req.cookies?.[ACCESS_COOKIE_NAME] as string | undefined;
  if (!token) {
    next(new AppError(401, "Authentication required.", "UNAUTHORIZED"));
    return;
  }

  const payload = verifyAccessToken(token);
  if (!payload) {
    next(new AppError(401, "Invalid or expired session.", "TOKEN_EXPIRED"));
    return;
  }

  req.userId = payload.sub;
  req.username = payload.username;
  next();
}
