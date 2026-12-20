import { createApp } from "./app";
import { env } from "./lib/env";
import { logger } from "./lib/logger";
import { getPrismaClient } from "./lib/prisma";

const app = createApp();
const server = app.listen(env.PORT, () => {
  logger.info({ port: env.PORT, env: env.NODE_ENV }, "KeyFlow API server listening");
});

async function shutdown(signal: string) {
  logger.info({ signal }, "Shutting down gracefully...");
  server.close(async () => {
    try {
      await getPrismaClient().$disconnect();
    } catch {
      // Ignore disconnect errors on shutdown
    }
    process.exit(0);
  });
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
