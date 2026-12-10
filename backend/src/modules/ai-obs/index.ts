/**
 * AI Observability (ai-obs) module — observe AI agents and LLM apps:
 * traces, spans, evals, experiments, datasets, and a registered-agent swarm.
 *
 * Wave 1 (store) delivers only the persistence schema. The NestJS module,
 * domain model, CQRS handlers, controllers, and RBAC wiring arrive in later waves.
 */
export * as AiObsDomain from "./domain";
export * as AiObsApplication from "./application";
export * as AiObsInfrastructure from "./infrastructure";
