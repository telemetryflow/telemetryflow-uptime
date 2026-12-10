import { ReportType, REPORT_TYPE_LABELS } from '../ReportType';

describe('ReportType', () => {
  it('should define all expected enum values', () => {
    expect(ReportType.UTILIZATION).toBe('utilization');
    expect(ReportType.RELIABILITY).toBe('reliability');
    expect(ReportType.ALERTING).toBe('alerting');
    expect(ReportType.UPTIME).toBe('uptime');
    expect(ReportType.USER_MANAGEMENT).toBe('user_management');
    expect(ReportType.OBSERVABILITY).toBe('observability');
    expect(ReportType.EXECUTIVE).toBe('executive');
    expect(ReportType.COMPREHENSIVE).toBe('comprehensive');
  });

  it('should have exactly 8 members', () => {
    const values = Object.values(ReportType);
    expect(values).toHaveLength(8);
  });

  it('REPORT_TYPE_LABELS should have an entry for every ReportType', () => {
    const types = Object.values(ReportType);
    for (const type of types) {
      expect(REPORT_TYPE_LABELS).toHaveProperty(type);
    }
  });

  it('REPORT_TYPE_LABELS should have no extra keys beyond defined types', () => {
    const labelKeys = Object.keys(REPORT_TYPE_LABELS);
    const typeValues = Object.values(ReportType) as string[];
    expect(labelKeys.sort()).toEqual(typeValues.sort());
  });

  it('every label should be a non-empty string', () => {
    for (const label of Object.values(REPORT_TYPE_LABELS)) {
      expect(typeof label).toBe('string');
      expect(label.length).toBeGreaterThan(0);
    }
  });

  it('REPORT_TYPE_LABELS maps known types to human-readable strings', () => {
    expect(REPORT_TYPE_LABELS[ReportType.UTILIZATION]).toBe('Utilization');
    expect(REPORT_TYPE_LABELS[ReportType.COMPREHENSIVE]).toBe('Comprehensive');
    expect(REPORT_TYPE_LABELS[ReportType.USER_MANAGEMENT]).toBe('User Management');
  });
});
