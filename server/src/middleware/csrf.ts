import type { NextFunction, Request, Response } from "express";
import { env } from "../lib/env";
import { AppError } from "./errorHandler";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * CSRF protection for cookie-based mutations.
 * Requires either the custom `X-Requested-With: KeyFlow` header (triggers CORS preflight cross-site)
 * OR a matching Origin header in the configured allowlist.
 */
export function csrfProtection(req: Request, _res: Response, next: NextFunction): void {
  if (SAFE_METHODS.has(req.method.toUpperCase())) {
    next();
    return;
  }

  const requestedWith = req.get("x-requested-with");
  if (requestedWith && requestedWith.toLowerCase() === "keyflow") {
    next();
    return;
  }

  const origin = req.get("origin")?.replace(/\/+$/, "");
  if (origin && env.CLIENT_ORIGINS.includes(origin)) {
    next();
    return;
  }

  next(new AppError(403, "CSRF validation failed.", "CSRF_INVALID"));
}
