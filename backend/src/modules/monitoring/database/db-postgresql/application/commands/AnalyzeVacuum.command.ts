/**
 * AnalyzeVacuum Command
 *
 * Triggers LLM-powered vacuum/autovacuum tuning analysis for a PostgreSQL instance.
 * Gathers current autovacuum config, dead tuple metrics, XID age, and vacuum history
 * to produce parameter change recommendations.
 */

export class AnalyzeVacuumCommand {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
  ) {}
}
