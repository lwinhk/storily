# Storily construction steps

This document is the chronological engineering log for building Storily. It
records installations, commands, generated components, verification results, and
why each step was performed. Secrets and machine-specific credentials must never
be recorded here.

## Phase 0: architecture

1. Created `docs/architecture/initial-design.md` to define the system
   boundaries, security invariants, data model, delivery model, and phased
   implementation plan before application scaffolding.
2. Created ADR-001 through ADR-016 in `docs/adr/` so consequential decisions and
   their trade-offs are reviewed independently and retained as project history.
3. Revised the design to use Keycloak from day one, Amazon EKS/ECR,
   domain-provider DNS, Let's Encrypt through cert-manager, a transactional
   outbox, and initially self-hosted S3-compatible storage in Kubernetes.

## Phase 1: foundation

### Toolchain inspection

Commands:

```powershell
node --version
corepack --version
pnpm --version
docker --version
docker compose version
```

Result:

- Node.js `v22.16.0` and Corepack `0.32.0` were available.
- `pnpm` was not exposed as a direct command.
- Docker and Docker Compose were not installed or not available on `PATH`.

Reason: Phase 1 depends on pnpm workspaces and Compose. Checking the environment
first distinguishes code failures from missing local tools and prevents claiming
container verification that was not performed.

### pnpm activation and dependency-version discovery

Commands:

```powershell
corepack prepare pnpm@latest --activate
corepack pnpm --version
corepack pnpm view <package> version
```

Result: Corepack downloaded pnpm and reported version `11.22.0`. The direct
`pnpm` shim was still unavailable in the current PowerShell environment, so all
subsequent pnpm commands use `corepack pnpm`. Current dependency versions were
queried from the npm registry before being pinned in manifests.

Reason: Corepack provides a reproducible package-manager version without a
global npm installation. Pinning resolved versions avoids non-deterministic
future installs.

### Test-first workspace acceptance

Created `tests/foundation.test.mjs`, then ran:

```powershell
node --test tests\foundation.test.mjs
```

Initial result: three expected failures because `package.json`, workspace files,
application manifests, Compose configuration, and CI did not yet exist.

Reason: the failing test establishes executable Phase 1 acceptance criteria
before implementation, following the repository's red-green-refactor rule.

### Workspace and shared-package scaffold

Created the root pnpm/Turborepo manifests, strict TypeScript configuration,
Prettier and ESLint configuration, ignore rules, and the initial
`@storily/types` and `@storily/config` packages with unit tests.

Reason:

- pnpm workspaces enforce explicit dependency ownership.
- Turborepo coordinates cached builds, tests, linting, and type checking.
- Strict shared TypeScript settings make unsafe boundaries visible early.
- Runtime Zod validation prevents environment variables and external data from
  being treated as trusted TypeScript values.
- Shared health contracts avoid unchecked or duplicated API response shapes.

Further Phase 1 steps and verification results are appended below as work
continues.

### Dependency installation

Command:

```powershell
corepack pnpm install
```

The first install resolved the workspace but pnpm rejected the unapproved build
script for `esbuild`. An initial `onlyBuiltDependencies` entry was recognized by
configuration inspection but pnpm 11's diagnostic required the newer explicit
`allowBuilds.esbuild: true` map, so the workspace setting was corrected and
`pnpm rebuild esbuild` was run. This permits only the build helper used by the
TypeScript test/dev toolchain without granting arbitrary dependency scripts.

`pnpm peers check` then showed that TypeScript 7.0.2 was newer than the
supported range of `typescript-eslint` 8.67.0. Queried the current compatible
TypeScript 6 release and pinned 6.0.3 instead. Respecting declared peer ranges
avoids relying on an untested compiler/linter combination.

Global Corepack shim creation failed because the Node installation directory was
not writable and PowerShell script execution was restricted. Generated a local
Corepack shim directory for this construction session:

```powershell
corepack enable --install-directory .tools
$env:PATH="$pwd\.tools;$env:PATH"
pnpm.cmd install --frozen-lockfile
```

`.tools/` is ignored and is not part of the product. CI uses
`pnpm/action-setup`, while developers with normal Corepack permissions use the
documented `corepack enable`. The final frozen install completed and ran only
the explicitly allowed `esbuild` postinstall. `pnpm peers check` reported no
peer dependency issues.

### Application foundations

Created:

- `apps/web`: Next.js App Router shell, root metadata/layout, landing page,
  standalone production output, and `/health` route.
- `apps/api`: Fastify composition, secure headers, safe production error
  mapping, `/health`, `/ready`, graceful shutdown, and strict validated
  configuration.
- `apps/worker`: independent process shell with validated configuration,
  structured logging, and graceful signal handling. Queue consumers
  intentionally remain absent until the asynchronous-processing phase.
- `packages/types`: shared Zod health response schema.
- `packages/config`: Zod-validated API and worker environment configuration.

Reason: separate web, API, and worker processes implement ADR-002 without adding
premature domain modules. Shared runtime schemas and configuration enforce the
accepted external-boundary rules from the start.

### Health and readiness tests

The first health tests were written around an injected readiness port. A later
architecture audit identified that the running server still used an always-ready
placeholder even though the design requires database connectivity. Added a
failing `TcpReadinessProbe` test before implementation, then implemented a
bounded TCP probe against the configured PostgreSQL host/port.

Commands:

```powershell
pnpm --dir apps/api test
pnpm lint
pnpm typecheck
```

Reason: liveness must remain healthy when a dependency fails, while readiness
must remove an API instance from service when PostgreSQL is unreachable.
Responses remain minimal and do not expose dependency names, addresses, or
credentials.

During test hardening:

- Source tests were targeted explicitly so compiled tests were not rediscovered.
- API setup was shared within the health suite to avoid redundant plugin
  startup.
- Fastify's deprecated request-logging option was removed; normal production
  request logging remains enabled while test logging is disabled.
- Unknown errors are narrowed safely; internal errors return a generic message
  and request ID rather than a stack or provider detail.

### Local infrastructure

Created `compose.yml`, `.env.example`, and a PostgreSQL initialization script.
The local stack contains:

- PostgreSQL 16 with loopback-only host exposure and a separate `keycloak`
  database/`keycloak_runtime` role.
- Redis with append-only persistence.
- pinned S3-compatible MinIO proof-of-concept storage with persistent data.
- pinned Keycloak 26.7.0 in local-only `start-dev` mode backed by its dedicated
  PostgreSQL database.

All services have health checks and persistent volumes. Default credentials are
explicitly local-only, `.env` files are ignored, and the README tells developers
to replace defaults.

Reason: Compose provides the accepted local equivalents of production stateful
dependencies. Keycloak's local development mode is deliberately not presented as
production configuration.

Docker execution commands were not run because `docker` and `docker compose` are
not installed or not on `PATH` in this environment. Compose service startup,
container health checks, and image builds therefore remain runtime verification
for a Docker-enabled machine.

### Container and CI foundations

Created multi-stage Dockerfiles for web, API, and worker. Runtime stages use the
unprivileged Node user, production environment mode, pinned Node images, and
only the required build/runtime artifacts. Workspace `node_modules` links
required by pnpm packages are included for API and worker runtimes. Added
`.dockerignore` to exclude secrets, caches, local dependencies, and build output
from build context.

Created `.github/workflows/ci.yml` with read-only repository permissions,
concurrency cancellation, a pinned Node version, pnpm cache, frozen
installation, formatting, lint, type checking, tests, and build.

Reason: Phase 1 establishes reproducible, immutable build inputs and the quality
gate; image publishing and EKS deployment remain Phase 9 work.

### Quality diagnostics and corrections

Commands used repeatedly during red-green-refactor:

```powershell
pnpm format
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm peers check
```

On this machine the installed binaries were sometimes invoked directly through
`node_modules/.bin` because the global pnpm shim could not be created. Turborepo
still executed each package's declared pnpm script with the workspace-local
shim.

Diagnostics corrected during verification:

- TypeScript 7 was replaced with supported TypeScript 6.0.3 after a peer-range
  failure from `typescript-eslint`.
- pnpm's build permission was narrowed to `esbuild` using `allowBuilds`.
- `.pnpm-store` and `.tools` were excluded from formatting, linting, and version
  control after the local tool workaround created them in the workspace.
- Strict ESLint findings for confusing void expressions and unsafe error values
  were fixed in source rather than suppressed.
- Shared configuration uses a framework-neutral environment record instead of a
  Node global type.
- Tests explicitly target source paths; this prevents TypeScript build output
  from being executed as a second copy of each test.
- Docker runtime stages include workspace package dependency links needed by
  pnpm's strict module layout.

### Final Phase 1 verification

Final commands:

```powershell
prettier --write .
prettier --check .
turbo run lint typecheck
node --test tests/foundation.test.mjs
turbo run test build
```

Final result:

- Format check: passed.
- ESLint: 6 workspace projects passed.
- Strict type check: 6 workspace projects passed.
- Foundation acceptance: 3 tests passed.
- Unit tests: API 3, configuration 2, shared types 1; all passed. Web and worker
  currently contain no unit-testable behavior and pass with no test files.
- Production builds: Next.js web, Fastify API, worker, and shared packages
  passed.
- Peer dependency check: passed.

The Next.js standalone build emitted a non-fatal Windows long-link warning while
recording Turborepo output. The build itself completed successfully.
Docker-based runtime verification is the only Phase 1 check not performed in
this environment.
