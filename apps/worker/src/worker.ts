import { parseWorkerConfig } from "@storily/config";
import pino from "pino";

const config = parseWorkerConfig(process.env);
const logger = pino({ level: config.LOG_LEVEL });

let stopping = false;

const shutdown = (signal: string): void => {
  if (stopping) return;
  stopping = true;
  logger.info({ signal }, "worker stopped");
  process.exitCode = 0;
};

process.once("SIGINT", () => {
  shutdown("SIGINT");
});
process.once("SIGTERM", () => {
  shutdown("SIGTERM");
});

logger.info(
  { environment: config.NODE_ENV },
  "worker started; no consumers registered",
);
