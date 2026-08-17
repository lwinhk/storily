# Storily Agent Guide

Storily is a multi-tenant resume-to-portfolio SaaS. Read the relevant files in
`docs/architecture/` and `docs/adr/` before changing architectural behavior.

## Repository conventions

- Use TypeScript in strict mode and pnpm workspaces.
- Keep `apps/api` a modular monolith. Domain modules may use
  `domain/application/infrastructure/presentation` where those boundaries add
  value; do not add ceremonial layers to trivial code.
- Keep the public portfolio renderer independent from dashboard features.
- Put shared runtime schemas and API contracts in `packages/types`; do not
  duplicate them or use unchecked JSON.
- Depend on interfaces at external boundaries (identity, storage, queue,
  document parsing, AI, telemetry). Keep vendor adapters replaceable.
- Inspect and extend existing patterns before introducing a new abstraction.

## Required workflow

- Work test-first: add a failing test, implement the smallest correct change,
  refactor, then run the relevant suite.
- Never remove, skip, or weaken a failing test merely to make CI pass.
- Keep changes focused and update architecture docs and ADRs when behavior or a
  significant decision changes.
- Never edit a migration already applied to a shared environment. Add a new,
  forward-compatible migration and document destructive changes.
- Before handoff, run the relevant subset of `pnpm format:check`, `pnpm lint`,
  `pnpm typecheck`, `pnpm test`, and `pnpm build`.

## Security and tenancy invariants

- Derive the user identity from validated authentication. Derive tenant context
  only after checking active membership; never trust a client-provided
  `tenant_id` by itself.
- Scope every tenant-owned repository operation by `tenantId`. Authorization is
  centralized policy code and must not be bypassed in controllers or jobs.
- Add negative tests proving Tenant A cannot read or mutate Tenant B resources.
- Private resumes, extracted text, AI metadata, emails, and administration data
  must never appear in public DTOs or public storage.
- Validate all external input and AI output at runtime. Never execute uploaded
  documents, generated HTML, or LLM-controlled JavaScript.
- Never commit secrets, log credentials/tokens/full resume content, expose stack
  traces in production, or use live AI calls in automated tests.

## Intended commands

After Phase 1 establishes the workspace:

```bash
pnpm install
pnpm dev
pnpm test
pnpm test:unit
pnpm test:integration
pnpm test:e2e
pnpm lint
pnpm typecheck
pnpm build
pnpm db:migrate
pnpm db:seed
```

Until then, `docs/architecture/initial-design.md` is the authoritative Phase 0
design. Do not begin Phase 1 without architecture review.
