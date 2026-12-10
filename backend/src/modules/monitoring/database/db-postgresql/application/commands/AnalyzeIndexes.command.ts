/**
 * AnalyzeIndexes Command
 *
 * Triggers LLM-powered index recommendation analysis for a PostgreSQL instance.
 * Gathers sequential scan patterns, existing index stats, table sizes, and
 * missing index candidates to produce CREATE INDEX suggestions.
 */

export class AnalyzeIndexesCommand {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
  ) {}
}
