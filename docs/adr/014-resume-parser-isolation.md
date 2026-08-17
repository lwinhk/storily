# ADR-014: Isolated resume parsing and malware controls

- Status: Accepted
- Date: 2026-08-17
- Decision owners: Project owner

## Context

PDF and DOCX uploads are attacker-controlled complex files. Parser defects,
decompression bombs, embedded content, and malicious documents can threaten the
worker, cluster, tenant data, and downstream AI processing.

## Proposed decision

Validate upload size, extension, declared MIME type, and magic bytes before
storage. Quarantine new objects until scanning and validation pass. Parse
outside the API in a dedicated short-lived Kubernetes job or sandboxed worker
with a read-only root filesystem, non-root identity, dropped capabilities,
restrictive seccomp profile, CPU/memory/temporary-storage/time limits,
decompression limits, and no network egress. Mount or stream only the single
object being processed and never execute document content, macros, embedded
programs, generated HTML, or scripts.

Keep `ResumeExtractor` and `MalwareScanner` ports vendor-neutral. Initially
select well-maintained PDF/DOCX libraries using synthetic fixtures and
adversarial test files. Require a stronger runtime sandbox such as gVisor or
Kata Containers, or a separate parsing service boundary, before accepting
untrusted public uploads in production; ordinary container isolation alone is
not the final security boundary.

## Alternatives considered

- Parse inside the API: least infrastructure, but exposes the public request
  process to parser compromise and resource exhaustion.
- Managed parser: may improve isolation and quality, but adds data-processing,
  residency, retention, cost, and vendor risks.
- Accept extracted text only: safer parsing boundary, but poor user experience
  and still allows malicious or misleading input.

## Consequences

Compromise and denial-of-service impact are reduced, but sandbox support,
scanning, fixtures, resource tuning, quarantine states, and safe failure
handling add work. Malware scanning does not prove a document safe; it
complements isolation.

## Open review questions

- Which parser libraries and malware scanner will be used?
- Does the selected EKS node/runtime support gVisor or Kata, or should parsing
  run in a separately isolated service?
- What file-size, page-count, decompression, CPU, memory, and timeout limits
  apply?
- Are password-protected or macro-enabled documents rejected?

## Review triggers

Reconsider after parser testing, a security incident, new file formats,
materially higher volume, or a managed service meeting privacy requirements.

## Reviewer comments

<!-- Add review comments here. -->
