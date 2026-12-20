import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "./app";
import type { GoogleVerifier } from "./lib/google";
import type { Mailer } from "./lib/mailer";
import { createMockDb } from "./test/mockDb";

const CSRF = { "X-Requested-With": "KeyFlow" };

function extractCookieValue(setCookies: string[] | string | undefined, name: string): string | null {
  const list = Array.isArray(setCookies) ? setCookies : setCookies ? [setCookies] : [];
  for (const header of list) {
    const match = header.match(new RegExp(`^${name}=([^;]+)`));
    if (match) return match[1];
  }
  return null;
}

describe("KeyFlow API", () => {
  let db = createMockDb();
  let lastResetUrl = "";
  let googleVerifier: GoogleVerifier;
  let mailer: Mailer;

  beforeEach(() => {
    db = createMockDb();
    lastResetUrl = "";
    googleVerifier = {
      verifyIdToken: vi.fn(async (idToken: string) => {
        if (idToken === "valid-google-token-new") {
          return {
            googleId: "gid-1001",
            email: "googleuser@example.com",
            emailVerified: true,
            name: "Google Pilot",
          };
        }
        if (idToken === "valid-google-token-link") {
          return {
            googleId: "gid-2002",
            email: "alice@example.com",
            emailVerified: true,
            name: "Alice Linked",
          };
        }
        throw new Error("Invalid Google ID token.");
      }),
    };
    mailer = {
      sendPasswordResetEmail: vi.fn(async (_to, resetUrl) => {
        lastResetUrl = resetUrl;
      }),
    };
  });

  const makeApp = () => createApp({ db, googleVerifier, mailer, disableRateLimit: true });

  it("responds ok on GET /api/health", async () => {
    const res = await request(makeApp()).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("ok");
  });

  it("enforces CSRF header on state-changing routes", async () => {
    const res = await request(makeApp())
      .post("/api/auth/login")
      .send({ email: "a@b.com", password: "Password1" });
    expect(res.status).toBe(403);
  });

  it("registers, fetches /me, logs out, logs in, and handles duplicate/wrong password", async () => {
    const app = makeApp();
    const agent = request.agent(app);

    const reg = await agent
      .post("/api/auth/register")
      .set(CSRF)
      .send({ username: "alice", email: "alice@example.com", password: "Password123" });
    expect(reg.status).toBe(201);
    expect(reg.body.user.username).toBe("alice");
    expect(reg.body.user.email).toBe("alice@example.com");

    // Duplicate email rejected
    const dup = await request(app)
      .post("/api/auth/register")
      .set(CSRF)
      .send({ username: "alice2", email: "alice@example.com", password: "Password123" });
    expect(dup.status).toBe(409);

    // /me succeeds with auth cookie
    const me = await agent.get("/api/auth/me");
    expect(me.status).toBe(200);
    expect(me.body.user.username).toBe("alice");

    // Wrong password rejected
    const badLogin = await request(app)
      .post("/api/auth/login")
      .set(CSRF)
      .send({ email: "alice@example.com", password: "WrongPassword1" });
    expect(badLogin.status).toBe(401);

    // Logout clears session
    const out = await agent.post("/api/auth/logout").set(CSRF);
    expect(out.status).toBe(204);

    const afterOut = await agent.get("/api/auth/me");
    expect(afterOut.status).toBe(401);

    // Re-login succeeds
    const login = await agent
      .post("/api/auth/login")
      .set(CSRF)
      .send({ email: "alice@example.com", password: "Password123" });
    expect(login.status).toBe(200);
    expect(login.body.user.username).toBe("alice");
  });

  it("rotates refresh tokens and detects reuse", async () => {
    const app = makeApp();
    const reg = await request(app)
      .post("/api/auth/register")
      .set(CSRF)
      .send({ username: "rotator", email: "rotator@example.com", password: "Password123" });
    expect(reg.status).toBe(201);

    const initialRefresh = extractCookieValue(reg.headers["set-cookie"], "kf_refresh");
    expect(initialRefresh).toBeTruthy();

    // First refresh rotates token
    const refreshed = await request(app)
      .post("/api/auth/refresh")
      .set(CSRF)
      .set("Cookie", [`kf_refresh=${initialRefresh}`]);
    expect(refreshed.status).toBe(200);
    const secondRefresh = extractCookieValue(refreshed.headers["set-cookie"], "kf_refresh");
    expect(secondRefresh).toBeTruthy();
    expect(secondRefresh).not.toBe(initialRefresh);

    // Reusing old refresh token must fail
    const reused = await request(app)
      .post("/api/auth/refresh")
      .set(CSRF)
      .set("Cookie", [`kf_refresh=${initialRefresh}`]);
    expect(reused.status).toBe(401);
    expect(reused.body.code).toBe("REFRESH_REUSED");
  });

  it("handles Google login creation and account linking by email", async () => {
    const app = makeApp();

    // First create local user alice@example.com
    await request(app)
      .post("/api/auth/register")
      .set(CSRF)
      .send({ username: "alice", email: "alice@example.com", password: "Password123" });

    // Google login with matching email links existing account
    const linked = await request(app)
      .post("/api/auth/google")
      .set(CSRF)
      .send({ idToken: "valid-google-token-link" });
    expect(linked.status).toBe(200);
    expect(linked.body.user.username).toBe("alice");
    expect(linked.body.user.googleLinked).toBe(true);

    // Google login with new email creates a new account
    const created = await request(app)
      .post("/api/auth/google")
      .set(CSRF)
      .send({ idToken: "valid-google-token-new" });
    expect(created.status).toBe(200);
    expect(created.body.user.email).toBe("googleuser@example.com");

    // Invalid token rejected
    const bad = await request(app)
      .post("/api/auth/google")
      .set(CSRF)
      .send({ idToken: "invalid-google-token-value" });
    expect(bad.status).toBe(401);
  });

  it("completes forgot-password and reset-password flow", async () => {
    const app = makeApp();
    await request(app)
      .post("/api/auth/register")
      .set(CSRF)
      .send({ username: "resetter", email: "reset@example.com", password: "OldPassword1" });

    const forgot = await request(app)
      .post("/api/auth/forgot-password")
      .set(CSRF)
      .send({ email: "reset@example.com" });
    expect(forgot.status).toBe(200);
    expect(lastResetUrl).toContain("token=");

    const token = new URL(lastResetUrl).searchParams.get("token")!;
    expect(token).toBeTruthy();

    const reset = await request(app)
      .post("/api/auth/reset-password")
      .set(CSRF)
      .send({ token, password: "NewPassword2" });
    expect(reset.status).toBe(200);

    // Old password fails
    const oldLogin = await request(app)
      .post("/api/auth/login")
      .set(CSRF)
      .send({ email: "reset@example.com", password: "OldPassword1" });
    expect(oldLogin.status).toBe(401);

    // New password works
    const newLogin = await request(app)
      .post("/api/auth/login")
      .set(CSRF)
      .send({ email: "reset@example.com", password: "NewPassword2" });
    expect(newLogin.status).toBe(200);

    // Reusing reset token fails
    const reuse = await request(app)
      .post("/api/auth/reset-password")
      .set(CSRF)
      .send({ token, password: "AnotherPassword3" });
    expect(reuse.status).toBe(400);
  });

  it("validates results plausibility, serves stats/settings, and keeps leaderboard email-free", async () => {
    const app = makeApp();
    const agent = request.agent(app);

    // Unauthenticated access rejected
    expect((await request(app).get("/api/results")).status).toBe(401);
    expect((await request(app).get("/api/stats")).status).toBe(401);
    expect((await request(app).get("/api/settings")).status).toBe(401);

    await agent
      .post("/api/auth/register")
      .set(CSRF)
      .send({ username: "pro_typist", email: "secret@example.com", password: "Password123" });

    // Valid 60s @ 80 WPM (400 correct chars)
    const validRes = await agent.post("/api/results").set(CSRF).send({
      mode: "time",
      duration: 60,
      wpm: 80,
      rawWpm: 83,
      accuracy: 96.5,
      consistency: 90,
      charsCorrect: 400,
      charsIncorrect: 14,
      charsExtra: 0,
      charsMissed: 0,
      punctuation: false,
      numbers: false,
      difficulty: "normal",
      samples: [{ second: 60, wpm: 80, rawWpm: 83, errors: 2 }],
      keyTimings: [],
    });
    expect(validRes.status).toBe(201);

    // Reject impossible WPM (>350)
    const tooFast = await agent.post("/api/results").set(CSRF).send({
      mode: "time",
      duration: 60,
      wpm: 420,
      rawWpm: 425,
      accuracy: 100,
      consistency: 99,
      charsCorrect: 2100,
      charsIncorrect: 0,
      charsExtra: 0,
      charsMissed: 0,
      samples: [],
    });
    expect(tooFast.status).toBe(400);

    // Reject inconsistent char counts
    const mismatch = await agent.post("/api/results").set(CSRF).send({
      mode: "time",
      duration: 60,
      wpm: 150,
      rawWpm: 155,
      accuracy: 98,
      consistency: 90,
      charsCorrect: 50,
      charsIncorrect: 2,
      charsExtra: 0,
      charsMissed: 0,
      samples: [],
    });
    expect(mismatch.status).toBe(400);

    // Paginated results + stats
    const list = await agent.get("/api/results?mode=time&duration=60");
    expect(list.status).toBe(200);
    expect(list.body.total).toBe(1);

    const stats = await agent.get("/api/stats");
    expect(stats.status).toBe(200);
    expect(stats.body.bestWpm).toBe(80);
    expect(stats.body.currentStreak).toBe(1);

    // Settings PUT / GET
    const putSet = await agent
      .put("/api/settings")
      .set(CSRF)
      .send({ settings: { themeId: "paper", fontSize: 28 } });
    expect(putSet.status).toBe(200);
    const getSet = await agent.get("/api/settings");
    expect(getSet.body.settings.themeId).toBe("paper");

    // Leaderboard exposes username ONLY, never email
    const lb = await request(app).get("/api/leaderboard?mode=time&duration=60&period=all");
    expect(lb.status).toBe(200);
    expect(lb.body.entries).toHaveLength(1);
    expect(lb.body.entries[0].username).toBe("pro_typist");
    expect(lb.body.entries[0].email).toBeUndefined();
    expect(JSON.stringify(lb.body)).not.toContain("secret@example.com");
  });
});
