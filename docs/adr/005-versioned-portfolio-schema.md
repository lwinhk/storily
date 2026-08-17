# ADR-005: Versioned Zod portfolio schema with JSONB snapshots

- Status: Accepted
- Date: 2026-08-17
- Decision owners: Project owner

## Context

Portfolio content has structured sections, evolves over time, crosses API and AI
boundaries, and must remain renderable after schema changes.

## Proposed decision

Define versioned runtime schemas such as `PortfolioDataV1` in `packages/types`
using Zod. Store relational ownership and lifecycle metadata in columns and each
immutable portfolio snapshot as validated JSONB. Validate data on both reads and
writes, including AI output.

## Alternatives considered

- Fully relational portfolio sections: strong querying, but high schema and
  migration cost for a document-shaped model.
- Unvalidated JSON: flexible, but unsafe at external and rendering boundaries.

## Consequences

Contracts are shared and schema evolution is explicit. JSONB content is less
convenient for analytics and requires deliberate migrations or compatibility
readers as versions evolve.

## Review triggers

Reconsider if cross-portfolio analytics, partial updates, or relational
integrity for individual sections becomes a dominant requirement.

## Reviewer comments

<!-- Add review comments here. -->
