import { parseApiConfig } from "@storily/config";

import { buildApp } from "./app.js";
import { TcpReadinessProbe } from "./infrastructure/tcp-readiness.js";

const config = parseApiConfig(process.env);
const app = await buildApp({
  logger: true,
  readiness: new TcpReadinessProbe({
    host: config.DATABASE_HOST,
    port: config.DATABASE_PORT,
    timeoutMs: config.READINESS_TIMEOUT_MS,
  }),
});

const shutdown = async (signal: string): Promise<void> => {
  app.log.info({ signal }, "shutting down");
  await app.close();
  process.exitCode = 0;
};

process.once("SIGINT", () => void shutdown("SIGINT"));
process.once("SIGTERM", () => void shutdown("SIGTERM"));

try {
  await app.listen({ host: config.HOST, port: config.PORT });
} catch (error: unknown) {
  app.log.fatal({ error }, "API startup failed");
  process.exitCode = 1;
}
