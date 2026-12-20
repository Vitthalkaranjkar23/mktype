import dotenv from "dotenv";
dotenv.config();

import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding KeyFlow database...");

  const passwordHash = await bcrypt.hash("KeyFlowDemo123!", 12);

  const demoUsers = [
    { username: "alex_keys", email: "alex@keyflow.demo", baseWpm: 94 },
    { username: "maya_flow", email: "maya@keyflow.demo", baseWpm: 112 },
    { username: "liam_cadence", email: "liam@keyflow.demo", baseWpm: 78 },
    { username: "sofia_rhythm", email: "sofia@keyflow.demo", baseWpm: 103 },
  ];

  for (const demo of demoUsers) {
    const user = await prisma.user.upsert({
      where: { email: demo.email },
      update: {},
      create: {
        username: demo.username,
        email: demo.email,
        passwordHash,
      },
    });

    const existingCount = await prisma.result.count({ where: { userId: user.id } });
    if (existingCount > 0) continue;

    const results = [
      { mode: "time", duration: 15, mult: 1.08 },
      { mode: "time", duration: 30, mult: 1.0 },
      { mode: "time", duration: 60, mult: 0.94 },
      { mode: "time", duration: 120, mult: 0.89 },
      { mode: "words", duration: 25, mult: 1.02 },
      { mode: "words", duration: 50, mult: 0.96 },
    ];

    for (let i = 0; i < results.length; i++) {
      const cfg = results[i];
      const wpm = Math.round(demo.baseWpm * cfg.mult);
      const rawWpm = wpm + 4;
      const elapsedSec = cfg.mode === "time" ? cfg.duration : Math.round((cfg.duration * 5) / (wpm / 12));
      const charsCorrect = Math.round((wpm * 5 * elapsedSec) / 60);
      const charsIncorrect = Math.max(1, Math.round(charsCorrect * 0.025));
      const accuracy = Math.round((charsCorrect / (charsCorrect + charsIncorrect)) * 1000) / 10;

      const samples = [
        { second: Math.max(1, Math.round(elapsedSec * 0.33)), wpm: wpm - 3, rawWpm: rawWpm - 2, errors: 1 },
        { second: Math.max(2, Math.round(elapsedSec * 0.66)), wpm: wpm + 2, rawWpm: rawWpm + 2, errors: 1 },
        { second: Math.max(3, elapsedSec), wpm, rawWpm, errors: 0 },
      ];

      await prisma.result.create({
        data: {
          userId: user.id,
          mode: cfg.mode,
          duration: cfg.duration,
          wpm,
          rawWpm,
          accuracy,
          consistency: 88 + (i % 7),
          charsCorrect,
          charsIncorrect,
          charsExtra: 0,
          charsMissed: 0,
          punctuation: false,
          numbers: false,
          difficulty: "normal",
          samples,
          keyTimings: [],
          createdAt: new Date(Date.now() - i * 86_400_000),
        },
      });
    }
  }

  console.log("Seed complete. Demo login: alex@keyflow.demo / KeyFlowDemo123!");
}

main()
  .catch((err) => {
    console.error("Seed error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
