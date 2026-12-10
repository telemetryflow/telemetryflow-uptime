/**
 * AnalyzeQuery Command
 *
 * Triggers LLM-powered query optimization analysis for a PostgreSQL instance.
 * When queryid is provided, analyzes that specific query; otherwise analyzes
 * the top-N slowest queries across the instance.
 */

export class AnalyzeQueryCommand {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly queryid?: number,
  ) {}
}
