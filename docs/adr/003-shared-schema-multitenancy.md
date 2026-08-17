# ADR-003: Shared PostgreSQL schema with tenant-scoped rows

- Status: Accepted
- Date: 2026-08-17
- Decision owners: Project owner

## Context

Storily is multi-tenant and must prevent one tenant from reading or mutating
another tenant's data while keeping the MVP operationally affordable.

## Proposed decision

Use one PostgreSQL database and shared schema. Every tenant-owned row has a
non-null `tenant_id`; repository operations require it, authorization derives it
from active membership, and composite constraints prevent cross-tenant links.
Add PostgreSQL row-level security later as defense in depth after safe
transaction scoping through the connection pool is proven.

## Alternatives considered

- Schema per tenant: stronger namespace separation, but difficult migrations and
  connection management.
- Database per tenant: strongest isolation, but excessive cost and operations
  for the MVP.
- RLS from the first release: useful defense, but dangerous if session context
  is not reliably transaction-scoped.

## Consequences

Operations and reporting are simpler, but application correctness is
security-critical. Every tenant-owned path requires negative two-tenant tests,
including direct IDs, lists, jobs, storage, and publication.

## Review triggers

Reconsider for regulatory isolation, enterprise contractual requirements, noisy
neighbors, or proven safe adoption of RLS.

## Reviewer comments

<!-- Add review comments here. -->
