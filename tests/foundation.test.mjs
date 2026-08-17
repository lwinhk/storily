import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const requiredFiles = [
  "package.json",
  "pnpm-workspace.yaml",
  "turbo.json",
  "compose.yml",
  ".github/workflows/ci.yml",
  "apps/web/package.json",
  "apps/api/package.json",
  "apps/worker/package.json",
  "packages/config/package.json",
  "packages/types/package.json",
];

test("Phase 1 workspace foundation is present", () => {
  for (const path of requiredFiles) {
    assert.equal(existsSync(path), true, `${path} must exist`);
  }
});

test("root workspace exposes the documented quality commands", () => {
  const packageJson = JSON.parse(readFileSync("package.json", "utf8"));

  for (const script of [
    "build",
    "dev",
    "format:check",
    "lint",
    "test",
    "test:unit",
    "typecheck",
  ]) {
    assert.equal(
      typeof packageJson.scripts?.[script],
      "string",
      `${script} script must exist`,
    );
  }
});

test("local dependencies include PostgreSQL, Redis, object storage, and Keycloak", () => {
  const compose = readFileSync("compose.yml", "utf8");

  for (const service of [
    "postgres:",
    "redis:",
    "object-storage:",
    "keycloak:",
  ]) {
    assert.match(compose, new RegExp(`^  ${service}`, "m"));
  }
});
