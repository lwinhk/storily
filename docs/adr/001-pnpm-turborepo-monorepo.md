# ADR-001: pnpm workspace monorepo with Turborepo

- Status: Accepted
- Date: 2026-08-17
- Decision owners: Project owner

## Context

Storily needs one repository for its web, API, worker, shared contracts,
database, configuration, tests, and infrastructure. The workspace must enforce
explicit package boundaries while keeping cross-project tasks reproducible.

## Proposed decision

Use pnpm workspaces with Turborepo. Use TypeScript in strict mode and commit the
pnpm lockfile. Each application and package declares its own dependencies and
build surface.

## Alternatives considered

- npm workspaces: simpler default tooling, but weaker dependency strictness.
- Nx: richer workspace features, but more framework and configuration overhead.
- Separate repositories: stronger physical isolation, but excessive coordination
  cost for the initial product.

## Consequences

The project gains shared tooling, cached task execution, and atomic changes
across contracts and consumers. CI and package boundaries require deliberate
setup, and care is needed to avoid an undifferentiated shared package.

## Review triggers

Reconsider if repository scale, team ownership, build performance, or
independent release requirements exceed what this workspace can support.

## Reviewer comments

<!-- Add review comments here. -->
