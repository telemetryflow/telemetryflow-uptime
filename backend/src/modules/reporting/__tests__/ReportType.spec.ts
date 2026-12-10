import { ReportType, REPORT_TYPE_LABELS } from '../domain/value-objects/ReportType';

describe('ReportType enum', () => {
  it('should contain all 8 report types', () => {
    // Arrange & Act
    const values = Object.values(ReportType);

    // Assert
    expect(values).toHaveLength(8);
  });

  it('should include UTILIZATION, RELIABILITY, ALERTING', () => {
    expect(Object.values(ReportType)).toContain('utilization');
    expect(Object.values(ReportType)).toContain('reliability');
    expect(Object.values(ReportType)).toContain('alerting');
  });

  it('should include UPTIME, USER_MANAGEMENT, OBSERVABILITY', () => {
    expect(Object.values(ReportType)).toContain('uptime');
    expect(Object.values(ReportType)).toContain('user_management');
    expect(Object.values(ReportType)).toContain('observability');
  });

  it('should include EXECUTIVE and COMPREHENSIVE', () => {
    expect(Object.values(ReportType)).toContain('executive');
    expect(Object.values(ReportType)).toContain('comprehensive');
  });
});

describe('REPORT_TYPE_LABELS', () => {
  it('should have a label for every ReportType value', () => {
    // Arrange
    const types = Object.values(ReportType);

    // Act & Assert
    for (const type of types) {
      expect(REPORT_TYPE_LABELS[type]).toBeDefined();
      expect(typeof REPORT_TYPE_LABELS[type]).toBe('string');
      expect(REPORT_TYPE_LABELS[type].length).toBeGreaterThan(0);
    }
  });

  it('should map UTILIZATION to "Utilization"', () => {
    expect(REPORT_TYPE_LABELS[ReportType.UTILIZATION]).toBe('Utilization');
  });

  it('should map COMPREHENSIVE to "Comprehensive"', () => {
    expect(REPORT_TYPE_LABELS[ReportType.COMPREHENSIVE]).toBe('Comprehensive');
  });
});
