# ADR-006: Asynchronous processing through a queue port

- Status: Accepted
- Date: 2026-08-17
- Decision owners: Project owner

## Context

Document extraction and AI generation are slow, failure-prone, and must not run
inside an HTTP request or compromise API availability.

## Proposed decision

Expose a `JobQueue` application port and initially implement it with BullMQ and
Redis. Run parsing and generation in a separate worker with idempotent claims,
bounded retry and backoff, progress state, safe errors, and a terminal
dead-letter state. Use deterministic fakes in automated tests.

Use a transactional outbox from the first asynchronous workflow. The API writes
the business record and an outbox event in the same PostgreSQL transaction. A
relay claims unpublished events with safe concurrent locking, publishes them to
BullMQ, and records delivery state. Delivery is at least once: consumers remain
idempotent and use stable job/event identifiers because a crash after publish
but before marking the outbox row delivered can cause redelivery. Monitor outbox
age, retry count, and terminal publication failures, and retain delivered rows
only for a bounded diagnostic period.

## Alternatives considered

- Synchronous HTTP processing: simpler flow, but poor reliability and timeouts.
- A cloud queue initially: operationally robust, but couples the first version
  to a provider and may complicate local development.

## Consequences

Work survives transient failures and scales separately. The outbox prevents a
successful business transaction from silently losing its required job when Redis
is unavailable. It adds a table, relay, cleanup policy, monitoring, and
duplicate delivery handling; it does not provide exactly-once execution.

## Review triggers

Reconsider when durability, throughput, scheduling, or operational requirements
outgrow BullMQ and Redis.

## Reviewer comments

Just make sure the implementation is future-proof with adaptability for
scalability later.

Resolution note (2026-08-17): the queue remains behind `JobQueue`, while the
transactional outbox and idempotent consumers provide a scalable, replaceable
delivery boundary.
