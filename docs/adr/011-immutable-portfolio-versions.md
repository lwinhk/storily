# ADR-011: Immutable portfolio versions and an atomic published pointer

- Status: Accepted
- Date: 2026-08-17
- Decision owners: Project owner

## Context

Users need to edit drafts without changing the live portfolio accidentally, and
the system needs auditable publication and reliable rollback behavior.

## Proposed decision

Treat each saved portfolio version as an immutable snapshot. Publishing
validates the selected snapshot and active template, then atomically updates the
portfolio's published-version pointer, status, publication timestamp, and audit
record. Unpublishing clears the pointer without deleting versions.

## Alternatives considered

- Mutable live content: simpler storage, but edits can leak before review and
  historical state is lost.
- Copying content to a separate public table: isolates reads, but duplicates
  data and complicates consistency.

## Consequences

Live content is stable, publication is auditable, and rollback can select an
older valid snapshot. Storage grows over time and version retention needs
policy.

## Review triggers

Reconsider if collaboration, branching, storage growth, or regulatory deletion
requirements need a different version model.

## Reviewer comments

<!-- Add review comments here. -->
