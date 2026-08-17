import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { buildApp } from "./app.js";

let app: Awaited<ReturnType<typeof buildApp>>;

beforeAll(async () => {
  app = await buildApp({ readiness: { check: () => Promise.resolve(false) } });
}, 15_000);

afterAll(async () => app.close());

describe("health endpoints", () => {
  it("keeps liveness independent from dependencies", async () => {
    const response = await app.inject({ method: "GET", url: "/health" });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ service: "api", status: "ok" });
  });

  it("reports unavailable readiness without exposing dependency details", async () => {
    const response = await app.inject({ method: "GET", url: "/ready" });

    expect(response.statusCode).toBe(503);
    expect(response.json()).toEqual({ service: "api", status: "unavailable" });
  });
});
