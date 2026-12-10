/**
 * AI Observability — Domain layer (DDD).
 * Wave 1 is store-only. Wave 2 adds the ClickHouse row contracts shared by the
 * ingest normalizer + writer. Aggregates/value objects/events land in later waves.
 */
export * from "./types/AiObsSpanRow";
