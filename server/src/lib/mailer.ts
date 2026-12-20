import nodemailer from "nodemailer";
import { Resend } from "resend";
import { env } from "./env";
import { logger } from "./logger";

export interface Mailer {
  sendPasswordResetEmail: (to: string, resetUrl: string) => Promise<void>;
}

export function createMailer(): Mailer {
  return {
    async sendPasswordResetEmail(to: string, resetUrl: string) {
      const subject = "Reset your KeyFlow password";
      const html = `
        <div style="font-family: Inter, Arial, sans-serif; color: #111318; max-width: 520px; margin: 0 auto;">
          <h2 style="margin-bottom: 12px;">Reset your KeyFlow password</h2>
          <p style="line-height: 1.5; color: #475569;">
            We received a request to reset your password. Click the button below within the next hour.
          </p>
          <p style="margin: 24px 0;">
            <a href="${resetUrl}" style="display:inline-block;padding:12px 20px;background:#0284c7;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:600;">
              Reset Password
            </a>
          </p>
          <p style="font-size: 12px; color: #64748b;">
            If you did not request this, you can safely ignore this email.
          </p>
        </div>
      `;
      const text = `Reset your KeyFlow password using this link (valid for 1 hour):\n\n${resetUrl}\n\nIf you did not request this, ignore this email.`;

      if (env.RESEND_API_KEY) {
        const resend = new Resend(env.RESEND_API_KEY);
        await resend.emails.send({
          from: env.MAIL_FROM,
          to,
          subject,
          html,
          text,
        });
        return;
      }

      if (env.SMTP_HOST) {
        const transporter = nodemailer.createTransport({
          host: env.SMTP_HOST,
          port: env.SMTP_PORT ?? 587,
          secure: (env.SMTP_PORT ?? 587) === 465,
          auth:
            env.SMTP_USER && env.SMTP_PASS
              ? { user: env.SMTP_USER, pass: env.SMTP_PASS }
              : undefined,
        });
        await transporter.sendMail({
          from: env.MAIL_FROM,
          to,
          subject,
          html,
          text,
        });
        return;
      }

      if (env.NODE_ENV !== "production") {
        logger.info({ to, resetUrl }, "[DEV ONLY] Password reset link generated");
      } else {
        logger.warn({ to }, "No email provider configured (RESEND_API_KEY or SMTP_HOST)");
      }
    },
  };
}
