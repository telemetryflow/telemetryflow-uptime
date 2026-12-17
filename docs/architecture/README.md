# Architecture

> 📚 **[Documentation Home](../README.md)** · [Modules](../modules/) · [Security](../security/)

How **TelemetryFlow Uptime** fits together — the monorepo layout, the DDD/CQRS
backend, the dual-database data model, and the Vue 3 frontend.

## In this section

- **[System Overview](./overview.md)** — high-level topology, monorepo layout, DDD
  layers, CQRS flow, the uptime-check and status-page flows, multi-tenancy, and the
  technology stack.
- **[Database Schema](./database-schema.md)** — the PostgreSQL ERD + table details and
  the ClickHouse analytics tables (checks, audit, LLM usage).
- **[Frontend Guide](./frontend.md)** — the Vue 3 stack, routing, Pinia stores, the API
  client layer, component architecture and styling.

## Related

- Per-module internals: [Modules](../modules/)
- Security controls and tenancy isolation: [Security](../security/)
- The REST surface: [API Reference](../api-reference/)

---

<div align="center"><sub>TelemetryFlow Uptime v2.6.0 · Apache-2.0</sub></div>
