import { createConnection } from "node:net";

import type { ReadinessProbe } from "../application/readiness.js";

export interface TcpReadinessOptions {
  readonly host: string;
  readonly port: number;
  readonly timeoutMs: number;
}

export class TcpReadinessProbe implements ReadinessProbe {
  public constructor(private readonly options: TcpReadinessOptions) {}

  public check(): Promise<boolean> {
    return new Promise((resolve) => {
      const socket = createConnection({
        host: this.options.host,
        port: this.options.port,
      });
      let completed = false;

      const finish = (ready: boolean): void => {
        if (completed) return;
        completed = true;
        socket.destroy();
        resolve(ready);
      };

      socket.setTimeout(this.options.timeoutMs);
      socket.once("connect", () => {
        finish(true);
      });
      socket.once("error", () => {
        finish(false);
      });
      socket.once("timeout", () => {
        finish(false);
      });
    });
  }
}
