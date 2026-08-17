# Storily initial architecture design

Status: accepted; Phase 0 review gate passed  
Scope: Phase 0 only  
Last updated: 2026-08-17

## 1. Context, assumptions, and unresolved choices

Storily will begin as a modular monolith with three deployable processes from
one monorepo: a server-rendered web application, a REST API, and an asynchronous
worker. They share domain packages and one PostgreSQL database but have separate
runtime responsibilities. This keeps the MVP operationally simple while making
later extraction possible at explicit adapter and module boundaries.

Assumptions:

- Keycloak is the self-hosted OIDC provider from the first authentication
  implementation. Local development runs it through Compose; shared environments
  run it in Kubernetes.
- Every new user receives a personal tenant and may later join other tenants.
- Public slugs are globally unique for the initial `example.com/:slug` URL.
- A portfolio draft is mutable application state; every saved version is an
  immutable snapshot, and publishing selects exactly one snapshot.
- Resume parsing and AI generation are asynchronous and require explicit user
  review before publishing.
- The initial deployment region is selected per environment, with data residency
  reviewed before production.
- The MVP has modest traffic and can use one API and worker codebase, one queue,
  and one primary database without sacrificing correctness.

Choices to confirm during review:

- Keycloak uses a dedicated logical database and role on the initial PostgreSQL
  service, mandatory email verification, and Gmail SMTP for early low-volume
  verification/reset delivery. Backup frequency/RPO/RTO and the realm-promotion
  script tool remain to be confirmed. The application integration stays behind
  an identity port.
- PDF/DOCX parser implementation and isolation level must be validated against
  representative files. A managed parser may be preferable to an in-process
  library after security and quality testing.
- AI provider and model are configuration, not architecture. The first adapter
  may use OpenAI Structured Outputs, subject to privacy/data-processing review.
- Whether globally unique slugs remain the permanent URL rule before custom
  domains and subdomains are introduced.
- Retention periods, data residency, deletion SLA, and compliance obligations
  require product/legal decisions before production.

## 2. Proposed technology stack

| Area           | Choice                                                                | Rationale                                                                                                                                                                                                     |
| -------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Workspace      | pnpm workspaces + Turborepo                                           | pnpm is fast and strict about dependency boundaries; Turborepo supplies cached task orchestration without imposing application architecture.                                                                  |
| Language       | TypeScript, strict mode                                               | Shared types, strong refactoring support, and one primary language across UI, API, and worker.                                                                                                                |
| Web            | Next.js App Router + React                                            | Server rendering, metadata, image/font optimization, and route-level caching suit SEO-sensitive public portfolios; client components remain limited to interactive UI.                                        |
| API            | Fastify + TypeBox/OpenAPI integration                                 | Fast, low-overhead HTTP core with explicit plugins, schema-driven validation, secure defaults, and less framework ceremony than NestJS. Domain composition and dependency injection remain application-owned. |
| Validation     | Zod for domain/shared schemas                                         | One versioned runtime schema for portfolio content, form validation, AI boundary validation, and typed API contracts. HTTP adapters may compile equivalent JSON Schema for Fastify.                           |
| Database       | PostgreSQL 16 + Drizzle ORM                                           | SQL-oriented, typed queries and explicit versioned migrations; supports JSONB, UUID, transactional publication, and future row-level security without hiding SQL.                                             |
| Authentication | Self-hosted Keycloak OIDC from day one; BFF session                   | Identity remains provider-replaceable. OIDC uses Authorization Code + PKCE and exposes only an opaque or encrypted, Secure, HttpOnly session cookie to the browser.                                           |
| Queue          | BullMQ + Redis behind `JobQueue`                                      | Mature retry/backoff/progress primitives for the MVP. The port permits migration to SQS or another managed queue.                                                                                             |
| Storage        | `ObjectStorage` port; self-hosted S3-compatible storage in Kubernetes | The concrete implementation follows a proof of concept. Resumes use private tenant-scoped keys; raw uploads are transient under ADR-013. Independent backup is required outside the cluster failure domain.   |
| Tests          | Vitest, React Testing Library, Testcontainers, Playwright             | Fast unit tests, realistic PostgreSQL/Redis/S3 integration tests, accessible UI tests, and critical-path browser coverage.                                                                                    |
| Logging        | Pino structured JSON + OpenTelemetry hooks                            | Native Fastify fit, correlation fields, redaction, and vendor-neutral tracing/metrics extension points.                                                                                                       |
| Infrastructure | Amazon EKS managed node groups + Terraform                            | EKS runs web, API, worker, Keycloak, Redis, and initial object storage. DNS stays with the domain provider; cert-manager obtains and renews Let's Encrypt certificates.                                       |
| CI/CD          | GitHub Actions + Amazon ECR + EKS                                     | CI creates and scans immutable OCI images, pushes them to ECR, and deploys the same digests to EKS with protected environment approvals and AWS OIDC authentication.                                          |

Package versions will be pinned during Phase 1 after compatibility and security
checks. Production schema synchronization is prohibited; only reviewed Drizzle
migrations may alter the database.

## 3. Architecture and module boundaries

`apps/api` owns HTTP composition and the modular monolith. Major domains are
`auth`, `users`, `tenants`, `memberships`, `resumes`, `resume-processing`,
`portfolios`, `portfolio-versions`, `portfolio-templates`, `publishing`,
`media`, `audit`, and `health`. Complex modules use these inward dependencies:

```text
presentation -> application -> domain
                     ^             ^
                     |             |
               infrastructure implements ports
```

Domain and application code do not import Fastify, Drizzle, BullMQ, S3, or a
specific LLM SDK. Controllers validate/translate HTTP data and invoke use cases;
repositories and provider adapters implement application ports. Small modules
such as health may remain a plugin plus a dependency probe rather than mimic all
four layers.

Key ports include `UserRepository`, `TenantRepository`, `ResumeRepository`,
`PortfolioRepository`, `AuthorizationPolicy`, `ObjectStorage`, `JobQueue`,
`ResumeExtractor`, `PortfolioGenerator`, `AuditSink`, `Clock`, and
`IdGenerator`. Transactions are defined at use-case boundaries, particularly
version creation and publishing.

The web application consumes generated API client contracts. Its dashboard and
public renderer share only stable portfolio schemas and design tokens. A
`PortfolioTemplate` registry maps a trusted `templateKey` to source-controlled
React components. Portfolio JSON supplies text/data only; it never supplies
executable code or raw HTML.

### System diagram

```mermaid
flowchart LR
  Browser[Browser] -->|HTTPS| Ingress[Kubernetes ingress]
  Ingress --> Web[Next.js web]
  Web -->|REST / secure session| API[Fastify modular monolith]
  Browser -->|public route| Web
  Web -->|public DTO| API
  API --> OIDC[Self-hosted Keycloak OIDC]
  API --> PG[(PostgreSQL)]
  API --> S3[(Private object storage)]
  API --> Redis[(Redis / BullMQ)]
  Redis --> Worker[Worker process]
  Worker --> PG
  Worker --> S3
  Worker --> Parser[Isolated resume parser]
  Worker --> AI[AI provider adapter]
  API --> Obs[Logs / telemetry]
  Worker --> Obs
```

## 4. Proposed repository tree

Only `AGENTS.md` and this design document are created in Phase 0. The following
tree is the proposed Phase 1+ target, not an assertion that these files exist:

```text
/
├── apps/
│   ├── web/                       # Next.js dashboard + public renderer
│   │   └── src/{app,components,features,lib,templates}/
│   ├── api/                       # Fastify composition + domain modules
│   │   └── src/{bootstrap,modules,shared}/
│   └── worker/                    # queue consumers and process bootstrap
├── packages/
│   ├── types/                     # versioned Zod schemas and API DTOs
│   ├── shared/                    # narrow framework-neutral utilities
│   ├── config/                    # validated environment configuration
│   ├── database/                  # Drizzle schema, migrations, seed
│   ├── observability/             # logger and telemetry contracts
│   ├── eslint-config/
│   ├── typescript-config/
│   └── test-utils/
├── infrastructure/
│   ├── docker/                    # multi-stage Dockerfiles
│   └── terraform/
│       ├── modules/{network,app,database,storage,redis,observability}/
│       └── environments/{dev,staging,production}/
├── docs/
│   ├── architecture/
│   ├── adr/
│   ├── api/
│   └── database/
├── tests/e2e/
├── .github/workflows/{ci,deploy}.yml
├── AGENTS.md
├── README.md
├── compose.yml
├── pnpm-workspace.yaml
├── turbo.json
└── package.json
```

## 5. Database model

UUID primary keys use database-generated UUIDv7 if the selected PostgreSQL
extension/environment supports it, otherwise UUIDv4. Timestamps are
`TIMESTAMPTZ`. Mutable business records carry `created_at` and `updated_at`.
Tenant-owned foreign keys should prefer composite references where practical to
prevent cross-tenant relationships at the database layer, for example
`(tenant_id, portfolio_id)` referencing a matching unique key.

Every tenant-owned table has `tenant_id NOT NULL`, an index beginning with
`tenant_id`, and repository methods that require tenant context. Global tables
are limited to identities and template metadata. Slugs are normalized lowercase
and constrained globally unique for the MVP. `portfolio_versions` rows are
append-only; `portfolios.published_version_id` references a version belonging to
the same portfolio and tenant. That invariant may require a composite foreign
key plus a deferred migration after insertion order is resolved.

```mermaid
erDiagram
  USERS ||--o{ OAUTH_ACCOUNTS : has
  USERS ||--o{ TENANT_MEMBERSHIPS : joins
  USERS ||--o{ TENANTS : creates
  TENANTS ||--o{ TENANT_MEMBERSHIPS : contains
  TENANTS ||--o{ RESUMES : owns
  RESUMES ||--o{ RESUME_EXTRACTIONS : produces
  TENANTS ||--o{ PORTFOLIOS : owns
  RESUMES o|--o{ PORTFOLIOS : sources
  PORTFOLIOS ||--o{ PORTFOLIO_VERSIONS : versions
  PORTFOLIO_VERSIONS o|--o| PORTFOLIOS : published_as
  PORTFOLIO_TEMPLATES ||--o{ PORTFOLIOS : renders
  TENANTS ||--o{ PROCESSING_JOBS : schedules
  TENANTS o|--o{ AUDIT_LOGS : records
  USERS o|--o{ AUDIT_LOGS : acts

  USERS { uuid id PK string email }
  TENANTS { uuid id PK string slug string type }
  TENANT_MEMBERSHIPS { uuid id PK uuid tenant_id FK uuid user_id FK string role string status }
  OAUTH_ACCOUNTS { uuid id PK uuid user_id FK string provider string provider_subject }
  RESUMES { uuid id PK uuid tenant_id FK uuid user_id FK string storage_key string processing_status }
  RESUME_EXTRACTIONS { uuid id PK uuid tenant_id FK uuid resume_id FK jsonb structured_data }
  PORTFOLIOS { uuid id PK uuid tenant_id FK uuid published_version_id FK string slug string status }
  PORTFOLIO_VERSIONS { uuid id PK uuid tenant_id FK uuid portfolio_id FK int version_number jsonb content }
  PORTFOLIO_TEMPLATES { uuid id PK string key string version boolean is_active }
  PROCESSING_JOBS { uuid id PK uuid tenant_id FK uuid resource_id string job_type string status }
  AUDIT_LOGS { uuid id PK uuid tenant_id FK uuid actor_user_id FK string action jsonb metadata }
```

Database constraints include unique `(tenant_id, user_id)`, unique
`(portfolio_id, version_number)`, unique OAuth `(provider, provider_subject)`,
status/role checks or constrained enum domains, nonnegative file sizes and job
attempts, and progress between 0 and 100. JSONB schemas are validated in the
application on both write and read; schema version enables migration. Future RLS
policies use a transaction-local tenant setting as defense in depth, never as a
substitute for authorization.

## 6. Authentication and authorization

### Browser flow

```mermaid
sequenceDiagram
  actor U as User
  participant W as Next.js BFF
  participant I as Self-hosted OIDC provider
  participant A as API
  participant D as PostgreSQL
  U->>W: Sign in
  W->>I: Authorization request + PKCE + state + nonce
  I-->>W: Authorization code
  W->>I: Code + verifier
  I-->>W: Validated tokens
  W->>W: Create encrypted/opaque HttpOnly session
  W->>A: Server-side request with short-lived credential
  A->>A: Validate issuer, audience, signature, exp
  A->>D: Resolve user + active memberships
  A-->>W: Minimal current-user DTO
```

Cookies are `Secure`, `HttpOnly`, and `SameSite=Lax` (or stricter where flows
permit), rotated after login, and bounded in lifetime. State-changing BFF routes
receive origin checks and CSRF tokens as appropriate. Tokens are never stored in
browser localStorage. Account linking relies on verified issuer/subject
identity, not merely matching an unverified email.

Keycloak supplies OIDC from the first authentication implementation. It runs in
Compose locally and EKS in shared environments. `start-dev` and an ephemeral
identity database are restricted to local use. Shared environments use Keycloak
production mode, persistent PostgreSQL, explicit hostname/proxy configuration,
TLS at ingress, health checks, resource limits, backups, and tested upgrades.
Realm/client configuration is declarative and contains no committed secrets.
Keycloak owns a dedicated logical database and role on the shared PostgreSQL
service; application migrations and roles cannot access it. Mandatory email
verification and password-reset delivery initially use a dedicated Gmail account
with two-step verification and a revocable app password held in the secret
backend. Gmail is replaced when production volume or deliverability requires it.
Sanitized baseline realm configuration and ordered idempotent Admin API changes
are promoted from development to staging to production with environment secrets
injected separately. Initial identity recovery targets are 15-minute RPO,
four-hour RTO, daily encrypted base backups plus point-in-time recovery, 30-day
retention, pre-upgrade backups, and quarterly restore tests.

Authentication establishes `UserIdentity`; authorization separately constructs
`RequestContext { userId, tenantId, membershipId, role, requestId }`. Tenant
selection may arrive in a route or header, but becomes trusted context only
after active membership lookup. Central policies map roles to permissions:

- owner: all tenant permissions, including tenant management;
- admin: content/member management except ownership-sensitive operations;
- editor: create/read/update/publish portfolio and resume content;
- viewer: read private tenant content only.

Exact permission mappings are declared once and unit-tested. Use cases call a
policy with the required permission and resource tenant/ownership facts. Missing
or cross-tenant resources generally return 404 to reduce enumeration; 403 is
reserved for a known resource where disclosure is safe. Background jobs carry
tenant and initiating user IDs, re-load the scoped resource, and never treat
queue payload claims as authorization.

## 7. Multi-tenancy strategy

The shared-schema model is chosen for cost and operational simplicity. Isolation
is enforced in four layers:

1. Authentication middleware establishes the user.
2. Membership resolution validates the selected tenant and status.
3. Application policy verifies permission and any ownership constraint.
4. Repositories require `tenantId` and include it in every read, update, delete,
   join, and uniqueness query; composite database constraints prevent accidental
   cross-tenant links.

Raw unscoped access to tenant tables is restricted to migration/administrative
code and explicitly reviewed. Cache and storage keys include environment and
tenant IDs. Queue jobs, logs, audit records, and signed URLs preserve tenant
context. Integration tests seed two tenants and test list, direct-ID, mutation,
publication, job-status, storage, and slug boundary attacks. A future RLS phase
adds policies after connection-pool transaction scoping is proven safe.

## 8. Resume-to-portfolio processing pipeline

```mermaid
sequenceDiagram
  actor U as User
  participant API
  participant S as Private storage
  participant Q as Job queue
  participant W as Worker
  participant P as Parser
  participant AI as Portfolio generator
  participant DB as PostgreSQL
  U->>API: Upload PDF/DOCX + tenant context
  API->>API: Authorize; size, signature, MIME validation
  API->>S: Store under private tenant-scoped key
  API->>DB: Resume + outbox event in one transaction
  API->>Q: Enqueue resume_extract
  API-->>U: 202 + resume/job IDs
  W->>DB: Claim job idempotently
  W->>S: Read private object
  W->>P: Extract in isolated, bounded process
  P-->>W: Raw text + structured facts
  W->>DB: Save private extraction
  W->>AI: Facts + versioned prompt
  AI-->>W: Schema-targeted candidate JSON
  W->>W: Validate Zod schema; reject invalid output
  W->>DB: Create draft/version + metadata; complete job
  U->>API: Poll job and review editable draft
```

Uploads are streamed with a configurable limit, sanitized display filenames,
magic-byte/MIME verification, and approved PDF/DOCX allowlist. Files are never
executed or publicly addressable. Parsing runs outside the API with CPU, memory,
time, and decompression limits; an antivirus scanning port is inserted before
parsing when selected. Failures use bounded exponential retry and a terminal
dead-letter state, with safe user errors and detailed but non-sensitive logs.

`ResumeExtractor` produces source-grounded facts. `PortfolioGenerator` receives
only the necessary extraction, uses a version-controlled prompt, and returns
`unknown`. Zod validates it into `PortfolioDataV1`; invalid output is retried or
failed, never forwarded. Prompt/model/provider versions and uncertainty markers
are recorded without logging full prompts containing resume content. Tests use
deterministic fakes. Idempotency keys and unique job constraints prevent
duplicate processing. A transactional outbox relay publishes committed events to
BullMQ; at-least-once delivery is safe because consumers are idempotent.

## 9. Portfolio data and publishing

`PortfolioDataV1` is a discriminated/versioned Zod schema containing profile,
experience, education, projects, skills, certifications, publications, awards,
and links. It disallows unknown executable fields, validates URLs/dates/lengths,
and represents uncertain data explicitly. Presentation prose is separate from
source facts where provenance matters.

Editing updates a working draft. Saving creates the next immutable
`portfolio_versions` snapshot in a transaction. Publishing requires
authorization, validates the snapshot against its schema and active template,
then atomically sets `published_version_id`, `status`, and `published_at` and
writes an audit record. Editing afterward does not affect the live page.
Unpublishing clears the published pointer/status without deleting versions.

`GET /api/public/portfolios/:slug` performs a purpose-built query requiring
published status and a valid published version. It maps an allowlisted public
DTO and cannot access resume/extraction repositories. The Next.js
`/:portfolioSlug` route server-renders this DTO with canonical URL,
metadata/Open Graph fields, semantic landmarks, reduced-motion support, and
cache invalidation on publish. The trusted template registry renders
`CareerJourneyTemplateV1` initially. Animations use CSS transforms/opacity,
respect `prefers-reduced-motion`, and are progressive enhancement. No LLM HTML
or script is rendered.

Slug creation is normalized, reserved-word filtered, globally unique, and
race-safe through a database constraint. Future subdomains/custom domains map to
the same public portfolio resolver rather than changing content ownership.

## 10. CI/CD architecture

```mermaid
flowchart LR
  PR[Pull request] --> CI[Install + cache]
  CI --> Quality[Format, lint, typecheck]
  Quality --> Tests[Unit + integration + E2E]
  Tests --> Build[Build web, API, worker]
  Build --> Scan[Dependency, secret, image scans]
  Main[Merge to main] --> CI
  CI --> Image[Build once; tag by commit digest]
  Image --> ECR[Push to Amazon ECR]
  ECR --> Stage[Deploy to staging EKS]
  Stage --> Migrate[Forward-compatible migration task]
  Migrate --> Smoke[Health + workflow smoke tests]
  Smoke --> Approval[Protected production approval]
  Approval --> Prod[Deploy same image digest]
  Prod --> Verify[Smoke + observability checks]
```

CI runs with frozen lockfile and least-privilege permissions. PostgreSQL, Redis,
and S3-compatible test dependencies are disposable. Coverage gates begin around
80% lines/branches for security-sensitive domain packages and a lower repository
aggregate (proposed 70%), then tighten based on useful tests rather than a
vanity target. Tenant isolation, authorization, publication, schema validation,
and job idempotency have explicit mandatory suites.

GitHub Actions authenticates to AWS with repository/environment-scoped OIDC and
assumes narrowly scoped ECR and EKS deployment roles; no long-lived AWS or
cluster administrator credential is stored in YAML. Production uses environment
approval and branch protection. Deployments use Kubernetes rolling updates with
readiness, liveness, and rollout health gates. Rollback normally restores the
previous workload revision and image digest. Migrations follow
expand/migrate/contract: releases remain compatible with both schemas,
destructive contraction occurs only after old pods are gone, and database
restore/PITR is a last-resort recovery rather than the normal rollback.

## 11. Amazon EKS reference architecture

Amazon EKS with managed node groups is the production workload platform.
Separate Deployments run the Next.js web application, API, worker, and Keycloak.
Services provide internal discovery; an ingress controller exposes only intended
web/API and identity endpoints. Production nodes span availability zones and
initially use On-Demand capacity for stateful and critical workloads. Spot is
introduced only for interruptible workers after disruption behavior is tested.
Workloads use pod disruption budgets, resource requests/limits, security
contexts, network policies, autoscaling where justified, and
readiness/liveness/startup probes.

The domain service provider remains authoritative for DNS. Its records point to
the Kubernetes ingress endpoint and are managed manually or through a narrowly
scoped provider integration. cert-manager completes ACME challenges and obtains
and renews Let's Encrypt certificates; certificate expiry is monitored. The
cluster ingress redirects HTTP to HTTPS and applies HSTS after validation.

Amazon ECR stores scanned immutable OCI images, and EKS deploys images by
digest. GitHub Actions uses AWS OIDC rather than long-lived AWS access keys.

Redis and the initial S3-compatible private object store run as dedicated
in-cluster stateful workloads. Object storage uses persistent volumes, dedicated
On-Demand capacity where required, anti-affinity, quotas, and an independently
administered backup or replica outside the cluster failure domain. PostgreSQL
ownership remains an explicit review decision; production must define
encryption, high availability, upgrades, restore testing, and failure ownership.
Stateful data never relies on ephemeral pod filesystems. Secrets are supplied
through Kubernetes Secrets backed by an encrypted secret-management mechanism;
they are not committed to Git. Workloads use distinct service accounts and
least-privilege IAM, network, and storage access. The web workload cannot read
resume objects.

Terraform modules expose small, versioned interfaces for infrastructure that can
be managed through provider APIs. Kubernetes manifests are packaged consistently
(for example with Helm or Kustomize) and reviewed in CI. Environment overlays do
not duplicate entire stacks. Remote Terraform state uses the chosen backend with
encryption, locking, separate state per environment, restricted access, and
recovery controls. State, rendered secrets, plans containing secrets, and secret
value files are ignored. Development may initially use local Compose rather than
a full Kubernetes environment.

## 12. Security and privacy considerations

Primary risks and controls:

| Risk                                | Initial controls                                                                                                                                              |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cross-tenant access / IDOR          | Membership-derived tenant context, centralized policies, scoped repositories, composite constraints, two-tenant negative tests, future RLS.                   |
| Resume disclosure                   | Private bucket, block public access, least-privilege roles, short signed URL TTL, encryption, no content logging, separate public DTO.                        |
| Malicious document / parser exploit | Magic-byte validation, limits, isolated worker/parser, patched libraries, timeouts, decompression limits, future malware scan/quarantine.                     |
| AI prompt injection or fabrication  | Treat document text as untrusted data, fixed prompts, structured outputs, schema validation, provenance/uncertainty, user review, no tool/code execution.     |
| Session theft / CSRF                | HTTPS/HSTS, Secure HttpOnly SameSite cookies, rotation, short lifetime, state/nonce/PKCE, CSRF/origin defenses.                                               |
| Injection / XSS                     | Parameterized ORM, input schemas, React output escaping, strict CSP, no arbitrary HTML, URL allowlists.                                                       |
| Abuse / denial of service           | Edge and per-user/tenant rate limits, body/file limits, queue quotas, concurrency/backpressure, timeouts and budgets.                                         |
| Secret/token leakage                | Encrypted secret management, least-privilege CI/deployment credentials, log redaction, dependency/secret scanning, no unnecessary provider token persistence. |
| Excessive public data               | Explicit allowlisted public schema, publish preview/consent, immutable version pointer, privacy regression tests.                                             |
| Supply-chain compromise             | Lockfile, automated updates, provenance-aware builds, dependency/image/SAST scans, minimal non-root images.                                                   |

Fastify config adds request IDs, secure headers, explicit CORS allowlists,
request size limits, safe errors, and environment-validated configuration. API
errors use `{ "error": { "code", "message", "requestId" } }`; production never
exposes stacks or database details. Audit logs cover authentication-relevant and
content mutations but exclude tokens, secrets, raw resume text, and generated
sensitive payloads. IP collection is configurable and retention-limited.

The data lifecycle distinguishes private source document, private extraction,
editable portfolio content, and explicitly published version. Account deletion,
export, retention, and legal-hold behavior need documented workflows before
production. Backups and derived data must be included in deletion/retention
policy, with clear recovery-window caveats.

## 13. Testing strategy

Tests follow red-green-refactor and use deterministic clocks, IDs, storage,
queue, parser, and AI fakes where appropriate.

- Unit: role/permission policies, slug rules, portfolio schema, publication
  state transitions, AI validation, use cases, retry/idempotency rules,
  repository-port behavior with fakes.
- Integration: migrations and constraints on disposable PostgreSQL, real Drizzle
  repositories, authentication guards with signed test tokens, tenant scoping,
  REST validation/error contracts, Redis jobs, and MinIO storage permissions.
- Contract: provider adapters against recorded/synthetic non-sensitive fixtures;
  live AI calls are never part of CI.
- Frontend: form validation, auth/loading/error states, editor behavior,
  template accessibility, reduced motion, and error boundaries with React
  Testing Library.
- E2E: login/bootstrap tenant, upload synthetic resume, deterministic
  processing, review/edit, version, publish, and anonymous visit using
  Playwright. A second tenant must receive 404/403 for every private
  direct-object path.
- Nonfunctional: axe accessibility checks, upload fuzz/negative cases,
  dependency scanning, basic load tests for public reads, and restore/runbook
  exercises before production.

Readiness probes verify database connectivity with a tight timeout; liveness
does not fail merely because an external provider is unavailable. Structured-log
tests ensure correlation and redaction. CI records coverage and test artifacts
while excluding sensitive fixtures.

## 14. Implementation milestones

Each milestone is complete only when build, lint, typecheck, relevant tests,
migrations, docs, error handling, and tenancy/security checks pass.

1. **Architecture review (Phase 0):** approve this design, resolve identity and
   retention decisions, and create accepted ADRs.
2. **Foundation (Phase 1):** pnpm/Turborepo, strict TS, lint/format, Next.js,
   Fastify, worker shell, validated config, Compose,
   PostgreSQL/Redis/S3-compatible storage/Keycloak, health/readiness,
   Dockerfiles, README, and CI foundation.
3. **Database and tenancy (Phase 2):** versioned migrations, seed data,
   repositories, request context, policies, RBAC, audit baseline, and mandatory
   cross-tenant tests.
4. **Authentication (Phase 3):** Keycloak OIDC adapter and BFF session,
   callback/logout, identity provisioning and personal tenant transaction,
   `/me`, protected UI, realm configuration, auth and CSRF tests.
5. **Private resume upload (Phase 4):** storage port/adapters, safe streaming
   validation, metadata/API/UI, delete path, and privacy tests.
6. **Asynchronous processing (Phase 5):** transactional outbox relay, job
   port/BullMQ, idempotent worker, parser port, `PortfolioDataV1`, generator
   port/provider adapter, status UI/API, validation, retries, deterministic
   tests.
7. **Editor and versions (Phase 6):** editable form model, validation, immutable
   version creation, template registry/selection, accessible UX tests.
8. **Publishing (Phase 7):** atomic published pointer, public DTO/API, SEO
   route, animated accessible Career Journey template, cache invalidation,
   leakage and slug-race tests.
9. **Infrastructure (Phase 8):** Terraform modules/environments, Amazon EKS
   staging, ECR, encrypted stateful services and secrets, domain-provider DNS,
   cert-manager/Let's Encrypt TLS, alarms, and backup/restore validation.
10. **Delivery (Phase 9):** full PR CI, immutable OCI images, Kubernetes
    deployment, migrations, staging smoke tests, protected production promotion,
    certificate-renewal validation, and rollback drill.

## 15. Architecture decision records to create

ADRs are proposed now and should be created individually as `Accepted` only
after review:

| ADR     | Decision                                                                           | Key alternatives                                                |
| ------- | ---------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| ADR-001 | pnpm workspace monorepo with Turborepo                                             | npm workspaces, Nx, separate repositories                       |
| ADR-002 | Modular monolith with web/API/worker processes                                     | microservices, single universal process                         |
| ADR-003 | Shared PostgreSQL schema with tenant columns and future RLS                        | schema/database per tenant                                      |
| ADR-004 | Self-hosted Keycloak OIDC from the first authentication implementation             | temporary/permanent local authentication, browser token storage |
| ADR-005 | Versioned Zod portfolio schema using relational metadata + JSONB snapshots         | fully relational sections, unvalidated JSON                     |
| ADR-006 | Transactional outbox plus queue port, initially BullMQ/Redis                       | best-effort enqueue, synchronous HTTP, cloud queue initially    |
| ADR-007 | Amazon EKS managed-node platform, ECR, provider-managed DNS, and Let's Encrypt TLS | self-managed Kubernetes, ECS/Fargate, platform-managed DNS/TLS  |
| ADR-008 | Fastify modular API with application-owned DI                                      | NestJS, Express                                                 |
| ADR-009 | Drizzle with explicit SQL migrations                                               | Prisma, TypeORM, schema synchronization                         |
| ADR-010 | Private self-hosted S3-compatible object storage inside Kubernetes                 | managed object storage, database blobs, public bucket           |
| ADR-011 | Immutable portfolio versions and atomic published pointer                          | mutable live content                                            |
| ADR-012 | Trusted source-code React template registry                                        | database HTML, LLM-generated pages                              |
| ADR-013 | Short-lived raw resumes and explicit data deletion/retention                       | account-lifetime source retention, immediate source deletion    |
| ADR-014 | Sandboxed asynchronous resume parsing and malware controls                         | API-process parsing, managed parser                             |
| ADR-015 | Replaceable AI provider with minimum-data and no-training policy                   | self-hosted model, full-document transfer                       |
| ADR-016 | Globally unique slugs with protected redirects and future verified domains         | tenant path segments, subdomains initially                      |

## Review gate

No Phase 1 application scaffolding should begin until this document is reviewed.
The most consequential remaining review items are Keycloak database/email/config
operations, final retention periods and deletion SLA, parser sandbox and malware
scanner, AI provider/data-processing terms, EKS account/region/network topology,
PostgreSQL ownership, in-cluster object-store implementation and independent
backup, DNS integration, and slug reservation policy.
