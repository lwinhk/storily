# ADR-010: Private S3-compatible object storage behind a port

- Status: Accepted
- Date: 2026-08-17
- Decision owners: Project owner

## Context

Resumes contain sensitive personal data and must never be stored in public paths
or coupled directly to one storage vendor.

## Proposed decision

Define an `ObjectStorage` port. Start with self-hosted S3-compatible object
storage inside Kubernetes and use the same API contract locally. Select the
concrete implementation after a storage proof of concept.

Run it as a dedicated stateful workload with persistent volumes, anti-affinity,
resource limits, encryption, private networking, health monitoring, and a tested
operator/version upgrade procedure. Keys include environment and tenant
identifiers. Block public access and issue short-lived signed URLs only after
authorization. Enable lifecycle policy and versioning where appropriate. Back up
or replicate required objects to an independently administered failure domain; a
second copy in the same cluster is not a disaster-recovery backup.

## Alternatives considered

- Database blobs: transactional, but inefficient for large files and backups.
- Public object storage: operationally easy, but incompatible with resume
  privacy.
- Provider-specific calls in domain code: quick initially, but creates lock-in
  and weakens tests.

## Consequences

Storage vendors remain replaceable and private documents are isolated from
public portfolio delivery. Self-hosting keeps direct control of data and can be
inexpensive at small scale when cluster capacity already exists. It also makes
the team responsible for disk and node failures, multi-zone volume topology,
replication or erasure coding, upgrades, monitoring, capacity growth, data
repair, backup independence, and restore testing. Sharing the application
cluster increases correlated-failure risk and permits storage pressure to affect
application workloads unless quotas and dedicated nodes are used.

## Open review questions

- Which in-cluster S3-compatible implementation and operator will be used?
- Will production use dedicated On-Demand storage nodes, and which persistent
  volume/storage class supports the required availability-zone topology?
- What replication or erasure-coding layout and failure tolerance are required?
- Where is the independent backup or replica stored, and what are its RPO/RTO?
- What are the resume, extraction, backup, and deletion retention periods?

## Review triggers

Reconsider for residency obligations, storage scale, provider reliability, or
requirements that exceed S3-compatible semantics.

## Reviewer comments

Discuss if we don't store users' resumes at all. Discuss if we can read,
transform to JSON and delete it.

Resolution note (2026-08-17): ADR-013 now proposes transient source storage and
automatic deletion after extraction/review. Derived JSON is retained only as
needed and remains protected personal data rather than anonymized data.
