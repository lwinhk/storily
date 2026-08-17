import { createServer } from "node:net";

import { describe, expect, it } from "vitest";

import { TcpReadinessProbe } from "./tcp-readiness.js";

describe("TcpReadinessProbe", () => {
  it("reports whether the configured dependency accepts a connection", async () => {
    const server = createServer();
    await new Promise<void>((resolve) =>
      server.listen(0, "127.0.0.1", resolve),
    );
    const address = server.address();
    if (address === null || typeof address === "string")
      throw new Error("Expected a TCP address");

    const probe = new TcpReadinessProbe({
      host: "127.0.0.1",
      port: address.port,
      timeoutMs: 500,
    });

    await expect(probe.check()).resolves.toBe(true);
    await new Promise<void>((resolve, reject) => {
      server.close((error) => {
        if (error === undefined) resolve();
        else reject(error);
      });
    });
    await expect(probe.check()).resolves.toBe(false);
  });
});
