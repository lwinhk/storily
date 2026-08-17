# ADR-004: Self-hosted Keycloak OIDC from day one

- Status: Accepted
- Date: 2026-08-17
- Decision owners: Project owner

## Context

Storily needs secure authentication without coupling domain code to one identity
implementation. Maintaining a temporary first-party credential system would add
password storage, reset, verification, abuse prevention, and account-migration
work that would later be discarded.

## Proposed decision

Use self-hosted Keycloak from the first authentication implementation. Integrate
through OIDC Authorization Code with PKCE and a BFF session. The application
uses a provider-neutral `IdentityProvider` boundary and exposes only an opaque
or encrypted Secure, HttpOnly session cookie to the browser. Storily does not
store or verify user passwords itself.

Run Keycloak locally through Compose for early development and in Kubernetes for
shared environments. Realm, client, redirect URI, role/claim mapping, and email
settings are declarative, version-controlled configuration without committed
secrets. Use Keycloak production mode, a persistent PostgreSQL database,
explicit hostname/proxy configuration, TLS at ingress, health checks, resource
limits, backups, and tested upgrades. `start-dev` and ephemeral identity
databases are restricted to local development.

Use the same PostgreSQL service as Storily initially, but give Keycloak a
dedicated logical database, dedicated owner/login role, credentials, connection
pool, backup policy, and migration lifecycle. Storily application roles cannot
read Keycloak tables, and Keycloak cannot read Storily application databases.
Keycloak alone owns and migrates its database schema; Drizzle migrations never
touch it. This separation permits identity restore or upgrade rollback without
rolling back tenant application data.

Require verified email before normal application access. Initially configure
Keycloak SMTP with a dedicated Gmail account protected by two-step verification
and a revocable app password stored in the environment secret backend. Do not
commit or export the credential. Gmail is an early low-volume dependency, not
the assumed permanent production mail service; monitor delivery failures and
replace it with a transactional email provider when volume, deliverability,
support, or domain-authentication requirements demand it.

Treat realm configuration promotion like a database migration. Store a sanitized
baseline realm definition plus ordered, idempotent change scripts in Git.
Bootstrap a new environment from the baseline, then apply reviewed changes
through the Keycloak Admin API in development, staging, and production in that
order. Inject client and SMTP secrets from each environment's secret store. Do
not export a live realm and blindly overwrite the next environment: realm
imports do not safely reconcile existing realms and may contain
environment-specific state.

Pin Keycloak server, Operator, and custom-resource versions. Disable automatic
Operator upgrades. For every upgrade: read release and migration notes; test a
copy in development; back up the dedicated database and configuration; restore
that backup in staging and perform the upgrade there; run login, logout,
refresh, verification, reset, role/claim, and application smoke tests; then
promote during a controlled production window. Verify a database restore
regularly. If database migration makes the old server incompatible, rollback
means restoring both the old Keycloak version and its pre-upgrade database
backup.

Use an initial backup target of continuous PostgreSQL WAL archiving or
equivalent point-in-time recovery with an RPO of 15 minutes, daily encrypted
base backups retained for 30 days, and an RTO of four hours. Take an on-demand
backup before every Keycloak upgrade or realm migration. Run and record a
restore test at least quarterly and before the first production launch; a backup
is not considered valid until it has been restored successfully.

## Initial configuration baseline

The following is the initial reviewed baseline. Exact Keycloak option names are
captured in deployment configuration during Phase 1 and pinned to the selected
Keycloak version. Security-sensitive deviations require review.

### Realm and user registration

- Realm name: `storily`; never build application clients in the `master` realm.
- Self-registration: enabled.
- Login with email: enabled; email is normalized to lowercase for Storily's user
  record after Keycloak verification.
- Email verification: required before normal application access.
- Duplicate email addresses: disabled.
- Forgot-password flow: enabled.
- Remember-me: disabled initially; revisit after session UX testing.
- User-managed profile changes: enabled for name and verified email through an
  explicit re-verification flow.
- Administrative accounts: separate from ordinary user accounts, protected by
  phishing-resistant MFA where available, and never shared.

### Application client

- Client ID: `storily-web`.
- Client type: confidential server-side BFF client.
- Standard Authorization Code flow: enabled.
- PKCE method: `S256` required.
- Implicit flow, resource-owner password grant/direct access grants, service
  accounts, and device flow: disabled unless a later ADR explicitly needs them.
- Redirect URIs and post-logout redirect URIs: exact environment-specific HTTPS
  values; wildcards are prohibited outside local development.
- Web origins: exact environment origins; wildcard origins are prohibited.
- Client authentication: generated client secret initially, stored only in the
  environment secret backend and rotated at least every 90 days and after any
  suspected exposure. Private-key client authentication may replace it later.
- Token claims: stable Keycloak subject, issuer, audience, verified email, and
  only the minimum realm/client roles required by Storily. Tenant membership and
  tenant authorization are resolved by Storily, not trusted from editable user
  attributes or broad Keycloak roles.

### Sessions and tokens

- Access-token lifetime: 5 minutes.
- SSO session idle timeout: 30 minutes.
- SSO session maximum lifetime: 10 hours.
- Client session idle and maximum values: no longer than the realm SSO limits.
- Refresh-token rotation/revocation: enabled with no accepted reuse.
- Offline access/offline tokens: disabled initially.
- BFF session cookie: opaque or encrypted, `Secure`, `HttpOnly`, `SameSite=Lax`,
  scoped to the narrowest useful path/domain, rotated after authentication and
  privilege changes, and cleared on logout.
- Clock skew allowance: minimal and consistent across Keycloak, BFF, and API;
  cluster time synchronization is monitored.

These are starting values, not permanent product promises. Authentication tests
must cover expiry, refresh rotation, logout, concurrent sessions, clock skew,
and revocation before production.

### Password and abuse controls

- Minimum password length: 12 characters.
- Reject username/email inclusion and known-compromised values when a suitable
  privacy-preserving password check is selected.
- Password history: prevent reuse of the previous 5 passwords.
- Avoid forced periodic password expiry; require change after reset, compromise,
  or an administrative security event.
- Keycloak brute-force detection: enabled. Begin with 5 failed attempts, an
  increasing temporary wait starting at 60 seconds and capped at 15 minutes, and
  reset failure counters after 12 hours. Alert on sustained failures and tune
  using observed false positives; do not use permanent automatic lockout as the
  primary defense because it enables account denial of service.
- Edge and application rate limits complement Keycloak controls by source,
  account, and endpoint without revealing whether an account exists.

### Gmail SMTP

- Host: `smtp.gmail.com`; port: `587`; STARTTLS and SMTP authentication
  required.
- Account: `<GMAIL_SMTP_ACCOUNT>`; it must be a dedicated Gmail or Google
  Workspace mailbox with two-step verification, not a developer's personal
  account.
- Credential: a revocable app password stored in the environment secret backend.
- App-password secret reference: `<KEYCLOAK_GMAIL_APP_PASSWORD_SECRET>`.
- `From`: `<KEYCLOAK_EMAIL_FROM>`; display name: `Storily`; reply-to:
  `<KEYCLOAK_EMAIL_REPLY_TO>`. The project must control and verify these values;
  Gmail must not impersonate an unverified custom-domain sender.
- Verification/reset links: HTTPS production hostname, short expiry, single-use
  behavior where supported, and no sensitive values in application logs.
- Monitoring: page on any persistent SMTP authentication failure or three
  consecutive send failures; alert when the rolling 15-minute send-failure rate
  exceeds 2 percent or reset volume exceeds its normal baseline.
- Gmail is limited to development, staging, and a small invite-only beta.
  Migrate to a transactional mail provider before unrestricted public
  registration, or earlier on any quota rejection, unacceptable deliverability,
  required custom- domain authentication, or sustained failure-rate alert.

### Database and Kubernetes operation

- Database: `keycloak`; owner/login role: `keycloak_runtime`. Names may receive
  an environment prefix, but privileges remain separate from Storily roles.
- TLS is required for database connections outside a local development network.
- Keycloak schema changes are performed only by the pinned Keycloak release.
- Production starts with two Keycloak replicas across nodes/availability zones;
  development may use one.
- Use the Keycloak Operator with manual upgrade approval, a pinned optimized
  Keycloak image, readiness/liveness endpoints, pod anti-affinity, disruption
  budget, and explicit CPU/memory requests and limits.
- Expose user OIDC endpoints through ingress. Restrict the admin console and
  management/metrics endpoints to administrative networks or authenticated
  operational access; management endpoints are never public.
- Log authentication events and administrative changes without tokens,
  credentials, reset links, or sensitive profile payloads. Define retention and
  alerts before production.

### Configuration promotion

- Store a sanitized realm bootstrap definition under version control; it
  contains no users, credentials, sessions, or environment-specific secrets.
- Implement ordered idempotent realm changes as a small TypeScript
  administration tool using Keycloak's Admin API. Pin its dependencies and keep
  changes reviewed alongside application code.
- Apply each change to development, then staging, then production. CI may
  validate and plan changes; production application requires protected approval.
- Store redirect hosts, Gmail credentials, client secrets, and database
  credentials in environment configuration/secrets rather than the baseline.
- Record the last applied configuration change and fail safely if an expected
  prior change is missing. Do not automatically delete unknown production realm
  objects.
- Test login, logout, email verification, password reset, refresh, claims, and
  role behavior after every promoted change.

## Alternatives considered

- Temporary or permanent first-party authentication: fewer services initially,
  but makes Storily responsible for a long-lived credential system.
- Browser token storage: rejected due to token exposure and session risks.

## Consequences

Authentication is standards-based and replaceable, and the project avoids a
temporary credential migration. Keycloak adds an early service, database schema,
configuration, email delivery, monitoring, backup, and upgrade responsibility.
Local Compose keeps this practical before the shared Kubernetes environment is
available.

## Values to supply before deployment

- `<GMAIL_SMTP_ACCOUNT>`
- `<KEYCLOAK_GMAIL_APP_PASSWORD_SECRET>`
- `<KEYCLOAK_EMAIL_FROM>`
- `<KEYCLOAK_EMAIL_REPLY_TO>`

All policy defaults above are accepted as the initial baseline: 15-minute RPO,
four-hour RTO, 30-day backup retention, quarterly restore tests, five-minute
access tokens, 30-minute idle and ten-hour maximum sessions, 12-character
minimum passwords, five-password history, the documented temporary brute-force
waits, and 90-day client-secret rotation. Changes follow the review triggers
below.

## Review triggers

Reconsider if identity scale, federation, passkeys, enterprise SSO, or
operational burden changes materially.

## Reviewer comments

Start with basic email and password authentication. However, it should allow the
later use of 3rd party or self-host OIDC service.

Resolution note (2026-08-17): superseded by the subsequent review decision to
use Keycloak from day one. The original comment is retained as review history.
