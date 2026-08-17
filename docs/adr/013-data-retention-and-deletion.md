# ADR-013: Data minimization, retention, and deletion

- Status: Accepted
- Date: 2026-08-17
- Decision owners: Project owner

## Context

Resumes, extracted facts, generated drafts, identity data, logs, and backups
have different purposes and privacy risks. Keeping an uploaded resume
indefinitely is not required for normal portfolio rendering, but deleting it
before processing is complete prevents retry and user correction.

## Proposed decision

Treat the uploaded PDF/DOCX as transient processing input. Keep it private only
through extraction and user review, then delete it automatically no later than
seven days after successful extraction, or immediately when the user confirms
the draft and requests source deletion. Delete failed or abandoned uploads after
seven days unless the user retries them. A user may delete the source earlier
once no active job needs it.

The structured extraction and editable portfolio JSON may be retained while the
account needs them, but they remain private personal data subject to
authorization, export, correction, and deletion. Do not treat transformation to
JSON as anonymization. Account deletion queues deletion of source objects,
extractions, drafts, unpublished versions, identity links, and unnecessary
metadata. Published content is unpublished first. Minimal audit records may
retain non-content facts for a separately approved period.

Backups use a documented rolling expiry rather than surgical deletion from every
immutable backup. Deleted data is not restored into active service during
recovery; a post-restore deletion ledger reapplies deletions. Proposed initial
maximum backup retention is 30 days, subject to legal and recovery review.

## Alternatives considered

- Keep source resumes for the account lifetime: convenient for reprocessing, but
  increases breach impact and storage obligations.
- Delete immediately after extraction: strongest minimization, but prevents
  parser retry and source-based correction before review.
- Keep only published content: minimal storage, but removes drafts and editing
  continuity users reasonably expect.

## Consequences

Short source retention reduces exposure and storage needs. Reprocessing after
deletion requires a new upload. Deletion orchestration must cover database,
object storage, caches, queue payloads, search indexes, logs, and backup
recovery. The derived JSON still needs the same tenant isolation and privacy
controls as the resume because it contains substantially the same personal
information.

## Open review questions

- Are seven-day source retention and 30-day backup expiry acceptable?
- Does user confirmation delete the resume immediately or merely make it
  eligible for scheduled deletion?
- Which audit fields and retention period are legally or operationally
  necessary?
- What deletion completion SLA and legal-hold requirements apply?

## Review triggers

Reconsider when legal obligations, customer contracts, recovery objectives, or a
user-facing resume vault require different retention.

## Reviewer comments

<!-- Add review comments here. -->
