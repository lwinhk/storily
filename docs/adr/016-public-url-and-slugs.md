# ADR-016: Global portfolio slugs and future custom domains

- Status: Accepted
- Date: 2026-08-17
- Decision owners: Project owner

## Context

Public portfolios need stable, human-readable URLs. The initial route shape has
no tenant segment, so slug ownership and later custom-domain behavior must be
unambiguous and resistant to races, impersonation, and enumeration.

## Proposed decision

Use globally unique normalized slugs for the initial
`https://example.com/:portfolioSlug` route. Normalize to lowercase, define an
ASCII-safe character and length policy, reject reserved system words and
deceptive names, and enforce uniqueness with a database constraint rather than
an availability check alone. Public resolution returns only an allowlisted DTO
for a published immutable version.

Allow the owner to change a slug, but retain the previous slug as a bounded
redirect reservation so links do not immediately break or become available for
impersonation. Custom domains and subdomains later map verified hostnames to the
same portfolio resolver; they do not change tenant ownership or public DTO
rules. Domain verification uses an expiring challenge and prevents a hostname
from being claimed by multiple tenants.

## Alternatives considered

- Tenant-scoped slugs in the path: simpler uniqueness, but longer URLs and a
  different initial product identity.
- Subdomains from the first release: attractive branding, but adds wildcard DNS,
  cookie, TLS, abuse, and tenant-routing complexity.
- Reuse old slugs immediately: maximizes availability, but enables link takeover
  and impersonation.

## Consequences

Initial URLs are simple and deterministic. Global name scarcity requires clear
conflict UX, moderation and reservation policy, transactional changes, and tests
for concurrent claims. Redirect reservations consume names and need expiry or a
permanent policy.

## Open review questions

- What slug length, character, reserved-word, and moderation rules apply?
- Are previous slugs reserved permanently or for a defined period?
- Can one tenant publish multiple portfolios, and is each slug billed or
  limited?
- When are subdomains and custom domains introduced?

## Review triggers

Reconsider when custom domains, multiple brands, internationalized names, or
slug scarcity changes the URL model.

## Reviewer comments

<!-- Add review comments here. -->
