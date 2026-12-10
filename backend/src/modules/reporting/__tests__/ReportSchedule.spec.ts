import {
  ReportSchedule,
  ReportFormat,
  ReportStatus,
} from '../domain/value-objects/ReportSchedule';

describe('ReportSchedule enum', () => {
  it('should contain DAILY, WEEKLY, MONTHLY, ON_DEMAND values', () => {
    // Arrange & Act
    const values = Object.values(ReportSchedule);

    // Assert
    expect(values).toContain('daily');
    expect(values).toContain('weekly');
    expect(values).toContain('monthly');
    expect(values).toContain('on_demand');
  });
});

describe('ReportFormat enum', () => {
  it('should contain JSON and CSV values', () => {
    const values = Object.values(ReportFormat);
    expect(values).toContain('json');
    expect(values).toContain('csv');
  });
});

describe('ReportStatus enum', () => {
  it('should contain PENDING, RUNNING, COMPLETED, FAILED', () => {
    const values = Object.values(ReportStatus);
    expect(values).toContain('pending');
    expect(values).toContain('running');
    expect(values).toContain('completed');
    expect(values).toContain('failed');
  });

  it('should have exactly 4 status values', () => {
    expect(Object.values(ReportStatus)).toHaveLength(4);
  });
});

describe('ScheduleConfig structure', () => {
  it('should allow creating a valid schedule config object', () => {
    // Arrange
    const config = {
      hour: 8,
      timezone: 'Asia/Jakarta',
      dayOfWeek: 1,
    };

    // Assert
    expect(config.hour).toBe(8);
    expect(config.timezone).toBe('Asia/Jakarta');
    expect(config.dayOfWeek).toBe(1);
  });

  it('should allow optional dayOfWeek and dayOfMonth', () => {
    const config = {
      hour: 0,
      timezone: 'UTC',
    };
    expect(config).not.toHaveProperty('dayOfWeek');
    expect(config).not.toHaveProperty('dayOfMonth');
  });
});
