export class IngestPerformanceInsightsCommand {
  constructor(
    public readonly organizationId: string,
    public readonly workspaceId: string,
    public readonly clusterIdentifier: string,
    public readonly queries: Array<{
      instanceIdentifier: string;
      sqlDigest: string;
      sqlText: string;
      sqlTokenized: string;
      waitEvent: string;
      waitEventType: string;
      loadAas: number;
      callsPerSecond: number;
      avgLatencyMs: number;
      rowsExamined: number;
      rowsSent: number;
      dbUser: string;
      clientHost: string;
    }>,
  ) {}
}
