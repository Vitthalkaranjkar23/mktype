import dotenv from "dotenv";
dotenv.config();

import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  DATABASE_URL: z.string().default("postgresql://postgres:postgres@localhost:5432/keyflow?schema=public"),
  JWT_ACCESS_SECRET: z.string().min(16).optional(),
  JWT_REFRESH_SECRET: z.string().min(16).optional(),
  CLIENT_ORIGIN: z.string().default("http://localhost:5173"),
  COOKIE_SAMESITE: z.enum(["lax", "strict", "none"]).default("lax"),
  COOKIE_DOMAIN: z.string().optional(),
  GOOGLE_CLIENT_ID: z.string().optional(),
  MAIL_FROM: z.string().default("KeyFlow <no-reply@keyflow.local>"),
  RESEND_API_KEY: z.string().optional(),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().optional(),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
});

const parsed = envSchema.parse(process.env);

if (parsed.NODE_ENV === "production") {
  if (!parsed.JWT_ACCESS_SECRET || !parsed.JWT_REFRESH_SECRET) {
    throw new Error("JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be set in production.");
  }
}

export const env = {
  ...parsed,
  JWT_ACCESS_SECRET:
    parsed.JWT_ACCESS_SECRET ?? "dev-only-keyflow-access-secret-change-in-production",
  JWT_REFRESH_SECRET:
    parsed.JWT_REFRESH_SECRET ?? "dev-only-keyflow-refresh-secret-change-in-production",
  CLIENT_ORIGINS: parsed.CLIENT_ORIGIN.split(",")
    .map((o) => o.trim().replace(/\/+$/, ""))
    .filter(Boolean),
  PRIMARY_CLIENT_ORIGIN:
    parsed.CLIENT_ORIGIN.split(",")[0]?.trim().replace(/\/+$/, "") || "http://localhost:5173",
  COOKIE_DOMAIN: parsed.COOKIE_DOMAIN?.trim() || undefined,
  GOOGLE_CLIENT_ID: parsed.GOOGLE_CLIENT_ID?.trim() || undefined,
  RESEND_API_KEY: parsed.RESEND_API_KEY?.trim() || undefined,
  SMTP_HOST: parsed.SMTP_HOST?.trim() || undefined,
  SMTP_USER: parsed.SMTP_USER?.trim() || undefined,
  SMTP_PASS: parsed.SMTP_PASS?.trim() || undefined,
};
