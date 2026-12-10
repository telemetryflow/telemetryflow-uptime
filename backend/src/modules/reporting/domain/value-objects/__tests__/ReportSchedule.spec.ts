import {
  ReportSchedule,
  ReportStatus,
  ReportFormat,
  ScheduleConfig,
} from '../ReportSchedule';

describe('ReportSchedule', () => {
  it('should define all expected schedule values', () => {
    expect(ReportSchedule.DAILY).toBe('daily');
    expect(ReportSchedule.WEEKLY).toBe('weekly');
    expect(ReportSchedule.MONTHLY).toBe('monthly');
    expect(ReportSchedule.ON_DEMAND).toBe('on_demand');
  });

  it('should have exactly 4 members', () => {
    expect(Object.values(ReportSchedule)).toHaveLength(4);
  });
});

describe('ReportStatus', () => {
  it('should define all lifecycle status values', () => {
    expect(ReportStatus.PENDING).toBe('pending');
    expect(ReportStatus.RUNNING).toBe('running');
    expect(ReportStatus.COMPLETED).toBe('completed');
    expect(ReportStatus.FAILED).toBe('failed');
  });

  it('should have exactly 4 members', () => {
    expect(Object.values(ReportStatus)).toHaveLength(4);
  });
});

describe('ReportFormat', () => {
  it('should define JSON and CSV formats', () => {
    expect(ReportFormat.JSON).toBe('json');
    expect(ReportFormat.CSV).toBe('csv');
  });

  it('should have exactly 2 members', () => {
    expect(Object.values(ReportFormat)).toHaveLength(2);
  });
});

describe('ScheduleConfig', () => {
  it('should accept a valid config with only required fields', () => {
    const config: ScheduleConfig = { hour: 8, timezone: 'UTC' };
    expect(config.hour).toBe(8);
    expect(config.timezone).toBe('UTC');
    expect(config.dayOfWeek).toBeUndefined();
    expect(config.dayOfMonth).toBeUndefined();
  });

  it('should accept a config with all optional fields', () => {
    const config: ScheduleConfig = {
      dayOfWeek: 1,
      dayOfMonth: 15,
      hour: 9,
      timezone: 'Asia/Jakarta',
    };
    expect(config.dayOfWeek).toBe(1);
    expect(config.dayOfMonth).toBe(15);
    expect(config.hour).toBe(9);
    expect(config.timezone).toBe('Asia/Jakarta');
  });
});
