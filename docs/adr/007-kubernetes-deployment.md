# ADR-007: Amazon EKS deployment with provider-managed DNS and Let's Encrypt

- Status: Accepted
- Date: 2026-08-17
- Decision owners: Project owner

## Context

Storily needs a production platform for independently running web, API, worker,
and identity workloads without coupling application architecture to AWS ECS.

## Proposed decision

Use Amazon EKS with managed node groups as the initial production Kubernetes
service. Spread production nodes across availability zones and begin with
On-Demand capacity for stateful and critical workloads; introduce Spot only for
interruptible workers after disruption behavior is tested. Provision the VPC,
cluster, node groups, IAM, and supporting AWS resources with Terraform.

Deploy workloads using reviewed manifests packaged consistently with Helm or
Kustomize. Use the domain service provider as DNS authority. Point records to
the cluster ingress and use cert-manager with Let's Encrypt for ACME certificate
issuance and renewal. Build immutable OCI images in GitHub Actions, push them to
Amazon ECR, scan them, and deploy by digest. GitHub Actions authenticates to AWS
with repository/environment-scoped OIDC rather than long-lived AWS keys.

Kubernetes is the workload orchestrator, not an image registry. Amazon ECR is
the separate OCI registry in this design.

## Alternatives considered

- Self-managed Kubernetes: greater portability and control, but substantially
  more control-plane and node lifecycle work.
- AWS ECS/Fargate: lower orchestration overhead, but not Kubernetes.
- Serverless-only hosting: simple for some requests, but a weaker fit for
  workers, parsing isolation, and self-hosted identity.
- Platform-managed DNS and certificates: integrated, but conflicts with the
  selected domain-provider and Let's Encrypt control.

## Consequences

The Kubernetes workload model remains portable while AWS manages the EKS control
plane and managed-node lifecycle. EKS, EC2, load balancers, EBS, data transfer,
NAT, logging, and registry incur AWS cost. The team still owns Kubernetes and
add-on upgrades, workload security, IAM/RBAC, networking, observability, backup,
capacity, and cert-manager. Ephemeral pod storage is never authoritative.

## Open review questions

- Which AWS account structure, region, VPC CIDRs, public/private subnet layout,
  and cluster API endpoint access policy will be used?
- Which Kubernetes version and upgrade cadence will be supported?
- Will application manifests use Helm or Kustomize, and how will environments be
  promoted through GitOps or deployment workflows?
- Which ingress controller and AWS load-balancer integration will be used?
- How will IAM roles for service accounts or EKS Pod Identity, Kubernetes RBAC,
  namespaces, network policies, and secret encryption be configured?
- Which observability stack, log retention, alerts, and cost budgets are
  required?
- Which autoscaler, node sizes, availability-zone topology, disruption budgets,
  and resource quotas are required?
- PostgreSQL ownership remains to be decided. Redis starts in-cluster; object
  storage starts in-cluster under ADR-010.
- Which backup tool and independent restore location cover Kubernetes resources
  and persistent volumes, and what are the RPO/RTO targets?
- Will DNS updates remain manual or use a provider-specific automation path?
- Which Let's Encrypt ACME challenge type is supported by the DNS provider?

## Review triggers

Reconsider if cluster operating cost, team expertise, availability, or workload
scale makes another platform materially safer or simpler.

## Reviewer comments

<!-- Add review comments here. -->
