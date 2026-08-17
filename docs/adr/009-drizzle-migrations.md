# ADR-009: Drizzle ORM with explicit SQL migrations

- Status: Accepted
- Date: 2026-08-17
- Decision owners: Project owner

## Context

Storily needs typed PostgreSQL access while retaining control over tenant-aware
queries, composite constraints, indexes, JSONB, and production migrations.

## Proposed decision

Use Drizzle ORM with reviewed, versioned SQL migrations. Production schema
synchronization is prohibited. Use expand/migrate/contract for incompatible
changes and never edit a migration already applied to a shared environment.

## Alternatives considered

- Prisma: productive schema tooling, but less direct control for the intended
  SQL and migration patterns.
- TypeORM: mature ecosystem, but more runtime abstraction and metadata behavior.
- Raw SQL only: maximum control, but weaker TypeScript query ergonomics.

## Consequences

Queries remain close to SQL and strongly typed. The team owns migration review,
advanced constraint SQL, and compatibility during rolling deployments.

## Review triggers

Reconsider if Drizzle cannot support required PostgreSQL capabilities or its
migration tooling becomes a sustained risk.

## Reviewer comments

<!-- Add review comments here. -->
