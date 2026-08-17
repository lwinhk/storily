# ADR-015: AI provider and data-processing policy

- Status: Accepted
- Date: 2026-08-17
- Decision owners: Project owner

## Context

Resume facts sent to an AI provider are personal data. Model output may
fabricate facts, misunderstand prompt injection in a document, or produce
invalid content. Provider terms, location, retention, and training policies can
change independently of application code.

## Proposed decision

Access AI through a replaceable `PortfolioGenerator` port. Select a provider
only after confirming contractual data-processing terms, region/residency,
retention, subprocessor disclosure, deletion, security, and that Storily inputs
and outputs are not used to train shared models. Send the minimum structured
facts required for generation rather than the original document whenever
possible.

Treat all document text as untrusted data, use version-controlled prompts,
disable provider tools and code execution, request schema-targeted output, parse
the result as `unknown`, and validate it with the versioned Zod schema. Preserve
provenance and uncertainty, require explicit user review before publication, and
never log full resume prompts or generated sensitive payloads. Automated tests
use fakes; live provider calls are excluded from CI.

## Alternatives considered

- Self-host a model: greater data control, but significant quality, hardware,
  security, and model-operations responsibility.
- Send the complete source file: simpler integration, but unnecessary
  disclosure.
- Generate executable portfolio code: flexible, but incompatible with the
  trusted rendering boundary.

## Consequences

Providers and models remain replaceable and AI output cannot directly become
trusted application data. Provider review and ongoing terms monitoring are
required, generation may fail closed, and user review remains part of the
product.

## Open review questions

- Which provider/model and contractual plan meet the policy?
- Which data region, retention setting, and deletion verification are required?
- What per-tenant quotas, cost limits, fallback behavior, and human review UX
  apply?
- May users opt out of AI and build a portfolio manually?

## Review triggers

Reconsider when providers, terms, regulations, model capabilities, costs, or the
data sent to the model change materially.

## Reviewer comments

<!-- Add review comments here. -->
