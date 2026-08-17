import { z } from "zod";

const nodeEnvironment = z.enum(["development", "test", "production"]);

export const apiConfigSchema = z.object({
  DATABASE_HOST: z.string().min(1).default("127.0.0.1"),
  DATABASE_PORT: z.coerce.number().int().min(1).max(65_535).default(5432),
  HOST: z.string().min(1).default("0.0.0.0"),
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
    .default("info"),
  NODE_ENV: nodeEnvironment.default("development"),
  PORT: z.coerce.number().int().min(1).max(65_535).default(4000),
  READINESS_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .min(100)
    .max(10_000)
    .default(1_000),
});

export const workerConfigSchema = z.object({
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
    .default("info"),
  NODE_ENV: nodeEnvironment.default("development"),
});

export type ApiConfig = z.infer<typeof apiConfigSchema>;
export type WorkerConfig = z.infer<typeof workerConfigSchema>;

type Environment = Readonly<Record<string, string | undefined>>;

export function parseApiConfig(environment: Environment): ApiConfig {
  return apiConfigSchema.parse(environment);
}

export function parseWorkerConfig(environment: Environment): WorkerConfig {
  return workerConfigSchema.parse(environment);
}
