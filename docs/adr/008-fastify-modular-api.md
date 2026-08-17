# ADR-008: Fastify modular API with application-owned composition

- Status: Accepted
- Date: 2026-08-17
- Decision owners: Project owner

## Context

The API needs high-performance HTTP handling, runtime validation, OpenAPI
support, and modular composition without forcing framework concepts into domain
code.

## Proposed decision

Use Fastify for HTTP presentation and application-owned composition and
dependency injection. Controllers validate and translate requests, invoke use
cases, and map safe responses. Domain and application layers do not import
Fastify.

## Alternatives considered

- NestJS: comprehensive conventions and DI, but more ceremony and framework
  coupling than required.
- Express: broad ecosystem, but fewer secure schema-driven defaults.

## Consequences

The API remains lightweight and explicit. The team owns module conventions and
composition patterns that a larger framework would otherwise prescribe.

## Review triggers

Reconsider if project scale or team needs justify a stronger opinionated
application framework.

## Reviewer comments

<!-- Add review comments here. -->
