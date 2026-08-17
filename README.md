# Storily

Storily is a multi-tenant resume-to-portfolio SaaS. The repository currently
contains the Phase 1 application foundation: Next.js web, Fastify API, worker,
shared runtime schemas/configuration, and local infrastructure dependencies.

## Requirements

- Node.js 22 or newer
- Corepack and pnpm 11.22.0
- Docker with Compose for local infrastructure

Enable the pinned package manager and install dependencies:

```bash
corepack enable
pnpm install
```

If a system does not expose Corepack shims, use `corepack pnpm` in place of
`pnpm`.

## Local development

Copy `.env.example` to `.env` and change every placeholder password. The
checked- in defaults are only for loopback-bound local development.

```bash
docker compose up -d
pnpm dev
```

Local endpoints:

- Web: `http://localhost:3000`
- API liveness: `http://localhost:4000/health`
- API readiness: `http://localhost:4000/ready`
- Keycloak: `http://localhost:8080`
- Object-storage API/console: `http://localhost:9000` / `http://localhost:9001`

`/health` reports only whether the API process is alive. `/ready` may return 503
when required dependencies are unavailable; it never exposes credentials or
dependency internals.

## Quality commands

```bash
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

See `construction_steps.md` for the chronological build and verification log and
`docs/architecture/initial-design.md` for the accepted architecture direction.
