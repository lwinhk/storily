# ADR-002: Modular monolith with separate web, API, and worker processes

- Status: Accepted
- Date: 2026-08-17
- Decision owners: Project owner

## Context

The MVP needs clear domain boundaries and asynchronous processing without the
operational cost and distributed consistency problems of microservices.

## Proposed decision

Build a modular monolith with three deployable processes: a Next.js web
application, a Fastify REST API, and an asynchronous worker. Domain modules live
inside the API codebase and communicate through explicit application boundaries.

## Alternatives considered

- Microservices: independent scaling and ownership, but premature operational
  and consistency complexity.
- One universal process: simpler deployment, but couples request handling,
  rendering, and untrusted document processing.

## Consequences

Development and transactions remain straightforward while the worker can be
isolated and scaled separately. Module boundaries must be enforced by convention
and tests. A module may be extracted later only when evidence justifies it.

## Review triggers

Reconsider when a module requires independent scaling, security isolation,
availability, deployment cadence, or team ownership.

## Reviewer comments

<!-- Add review comments here. -->
