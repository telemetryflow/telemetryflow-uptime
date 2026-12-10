export class AuroraTopSQLDto {
  sqlDigest: string;
  sqlText: string;
  loadAas: number;
  callsPerSecond: number;
  avgLatencyMs: number;
  rowsExamined: number;
  rowsSent: number;
}

export class AuroraWaitEventDto {
  waitEvent: string;
  waitEventType: string;
  totalLoad: number;
  pct: number;
  isAuroraStorage: boolean;
}

export class AuroraPerformanceInsightsResponseDto {
  topSQL: AuroraTopSQLDto[];
  waitEvents: AuroraWaitEventDto[];
  totalLoad: number;
  interval: string;
  from: string;
  to: string;
}
