export interface ReadinessProbe {
  check(): Promise<boolean>;
}

export const alwaysReady: ReadinessProbe = {
  check: () => Promise.resolve(true),
};
