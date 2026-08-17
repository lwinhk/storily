# ADR-012: Trusted source-controlled React template registry

- Status: Accepted
- Date: 2026-08-17
- Decision owners: Project owner

## Context

Portfolio pages require expressive presentation while rendering user and AI-
generated content safely and consistently.

## Proposed decision

Maintain a trusted registry mapping versioned `templateKey` values to
source-controlled React components. Portfolio JSON supplies validated data only;
it cannot provide executable JavaScript or raw HTML. The public renderer remains
independent from dashboard features and respects accessibility and
reduced-motion preferences.

## Alternatives considered

- Database-stored HTML: flexible, but creates XSS and lifecycle risks.
- LLM-generated pages or code: highly variable and unsafe to execute.
- One hard-coded template: simplest, but prevents controlled template expansion.

## Consequences

Templates receive normal review, testing, and deployment controls. Adding or
changing templates requires a software release, and compatibility with existing
portfolio schema versions must be maintained.

## Review triggers

Reconsider if a safe declarative page builder or customer customization model is
required and can preserve the no-executable-content invariant.

## Reviewer comments

<!-- Add review comments here. -->
