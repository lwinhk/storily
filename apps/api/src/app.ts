import helmet from "@fastify/helmet";
import sensible from "@fastify/sensible";
import { serviceHealthSchema } from "@storily/types";
import Fastify, {
  type FastifyInstance,
  type FastifyReply,
  type FastifyRequest,
} from "fastify";

import { alwaysReady, type ReadinessProbe } from "./application/readiness.js";

export interface BuildAppOptions {
  readonly logger?: boolean;
  readonly readiness?: ReadinessProbe;
}

function getSafeClientError(
  error: unknown,
): { message: string; statusCode: number } | undefined {
  if (!(error instanceof Error)) return undefined;

  const { statusCode } = error as Error & { statusCode?: unknown };
  if (typeof statusCode !== "number" || statusCode < 400 || statusCode >= 500)
    return undefined;

  return { message: error.message, statusCode };
}

export async function buildApp(
  options: BuildAppOptions = {},
): Promise<FastifyInstance> {
  const app = Fastify({
    logger: options.logger ?? false,
    requestIdHeader: "x-request-id",
  });
  const readiness = options.readiness ?? alwaysReady;

  await app.register(sensible);
  await app.register(helmet, {
    contentSecurityPolicy: false,
  });

  app.get("/health", async (_request, reply) => {
    return reply.send(
      serviceHealthSchema.parse({ service: "api", status: "ok" }),
    );
  });

  app.get("/ready", async (_request, reply) => {
    const ready = await readiness.check();
    const health = serviceHealthSchema.parse({
      service: "api",
      status: ready ? "ok" : "unavailable",
    });

    return reply.code(ready ? 200 : 503).send(health);
  });

  app.setErrorHandler(
    (error: unknown, request: FastifyRequest, reply: FastifyReply) => {
      request.log.error({ error }, "request failed");
      const clientError = getSafeClientError(error);
      const statusCode = clientError?.statusCode ?? 500;
      const message = clientError?.message ?? "An unexpected error occurred";

      return reply.status(statusCode).send({
        error: {
          code: statusCode === 500 ? "INTERNAL_SERVER_ERROR" : "REQUEST_FAILED",
          message,
          requestId: request.id,
        },
      });
    },
  );

  return app;
}
