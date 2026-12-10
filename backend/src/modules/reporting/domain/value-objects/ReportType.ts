export enum ReportType {
  UTILIZATION = 'utilization',
  RELIABILITY = 'reliability',
  ALERTING = 'alerting',
  UPTIME = 'uptime',
  USER_MANAGEMENT = 'user_management',
  OBSERVABILITY = 'observability',
  EXECUTIVE = 'executive',
  COMPREHENSIVE = 'comprehensive',
}

export const REPORT_TYPE_LABELS: Record<ReportType, string> = {
  [ReportType.UTILIZATION]: 'Utilization',
  [ReportType.RELIABILITY]: 'Reliability',
  [ReportType.ALERTING]: 'Alerting',
  [ReportType.UPTIME]: 'Uptime',
  [ReportType.USER_MANAGEMENT]: 'User Management',
  [ReportType.OBSERVABILITY]: 'Observability',
  [ReportType.EXECUTIVE]: 'Executive',
  [ReportType.COMPREHENSIVE]: 'Comprehensive',
};
