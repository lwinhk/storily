import { describe, expect, it } from "vitest";

import { serviceHealthSchema } from "./index.js";

describe("serviceHealthSchema", () => {
  it("rejects unrecognized health states", () => {
    expect(() =>
      serviceHealthSchema.parse({ service: "api", status: "unknown" }),
    ).toThrow();
  });
});
