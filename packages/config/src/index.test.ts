import { describe, expect, it } from "vitest";

import { parseApiConfig } from "./index.js";

describe("parseApiConfig", () => {
  it("applies safe development defaults", () => {
    expect(parseApiConfig({})).toMatchObject({
      DATABASE_HOST: "127.0.0.1",
      DATABASE_PORT: 5432,
      NODE_ENV: "development",
      PORT: 4000,
      READINESS_TIMEOUT_MS: 1_000,
    });
  });

  it("rejects an invalid port", () => {
    expect(() => parseApiConfig({ PORT: "70000" })).toThrow();
  });
});
