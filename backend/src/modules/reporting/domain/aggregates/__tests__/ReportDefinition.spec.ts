import { ReportDefinition } from '../ReportDefinition';
import { ReportType, ReportSchedule, ReportFormat } from '../../value-objects';

const BASE_PARAMS = {
  organizationId: 'org-001',
  name: 'Weekly Summary',
  createdBy: 'user-001',
};

describe('ReportDefinition.create', () => {
  it('should assign a UUID id on creation', () => {
    const def = ReportDefinition.create(BASE_PARAMS);
    expect(typeof def.getId()).toBe('string');
    expect(def.getId().length).toBeGreaterThan(0);
  });

  it('should use default type COMPREHENSIVE when not provided', () => {
    const def = ReportDefinition.create(BASE_PARAMS);
    expect(def.getType()).toBe(ReportType.COMPREHENSIVE);
  });

  it('should use default schedule ON_DEMAND when not provided', () => {
    const def = ReportDefinition.create(BASE_PARAMS);
    expect(def.getSchedule()).toBe(ReportSchedule.ON_DEMAND);
  });

  it('should use default format JSON when not provided', () => {
    const def = ReportDefinition.create(BASE_PARAMS);
    expect(def.getFormat()).toBe(ReportFormat.JSON);
  });

  it('should default enabled to true', () => {
    const def = ReportDefinition.create(BASE_PARAMS);
    expect(def.isEnabled()).toBe(true);
  });

  it('should use provided type, schedule, format, and recipients', () => {
    const def = ReportDefinition.create({
      ...BASE_PARAMS,
      type: ReportType.UPTIME,
      schedule: ReportSchedule.WEEKLY,
      format: ReportFormat.CSV,
      recipients: ['a@example.com'],
    });
    expect(def.getType()).toBe(ReportType.UPTIME);
    expect(def.getSchedule()).toBe(ReportSchedule.WEEKLY);
    expect(def.getFormat()).toBe(ReportFormat.CSV);
    expect(def.getRecipients()).toEqual(['a@example.com']);
  });

  it('should store organizationId, name, and createdBy', () => {
    const def = ReportDefinition.create(BASE_PARAMS);
    expect(def.getOrganizationId()).toBe('org-001');
    expect(def.getName()).toBe('Weekly Summary');
    expect(def.getCreatedBy()).toBe('user-001');
  });

  it('should initialise with empty domain events', () => {
    const def = ReportDefinition.create(BASE_PARAMS);
    expect(def.domainEvents).toHaveLength(0);
  });
});

describe('ReportDefinition.reconstitute', () => {
  const RECONSTITUTE_PROPS = {
    id: 'def-123',
    organizationId: 'org-001',
    name: 'Monthly Report',
    type: ReportType.RELIABILITY,
    sections: [{ type: 'cpu', enabled: true, title: 'CPU Usage' }],
    schedule: ReportSchedule.MONTHLY,
    format: ReportFormat.JSON,
    recipients: ['ops@example.com'],
    notificationChannelIds: ['ch-1'],
    filters: { env: 'production' },
    enabled: false,
    createdBy: 'user-002',
    createdAt: new Date('2025-01-01T00:00:00Z'),
    updatedAt: new Date('2025-06-01T00:00:00Z'),
  };

  it('should restore exact id and timestamps', () => {
    const def = ReportDefinition.reconstitute(RECONSTITUTE_PROPS);
    expect(def.getId()).toBe('def-123');
    expect(def.getCreatedAt()).toEqual(new Date('2025-01-01T00:00:00Z'));
    expect(def.getUpdatedAt()).toEqual(new Date('2025-06-01T00:00:00Z'));
  });

  it('should restore enabled=false without emitting events', () => {
    const def = ReportDefinition.reconstitute(RECONSTITUTE_PROPS);
    expect(def.isEnabled()).toBe(false);
    expect(def.domainEvents).toHaveLength(0);
  });

  it('should restore filters and notificationChannelIds', () => {
    const def = ReportDefinition.reconstitute(RECONSTITUTE_PROPS);
    expect(def.getFilters()).toEqual({ env: 'production' });
    expect(def.getNotificationChannelIds()).toEqual(['ch-1']);
  });
});

describe('ReportDefinition.update', () => {
  it('should update name and advance updatedAt', () => {
    const def = ReportDefinition.create(BASE_PARAMS);
    const before = def.getUpdatedAt().getTime();
    def.update({ name: 'New Name' });
    expect(def.getName()).toBe('New Name');
    expect(def.getUpdatedAt().getTime()).toBeGreaterThanOrEqual(before);
  });

  it('should leave unchanged fields intact when only one field supplied', () => {
    const def = ReportDefinition.create({
      ...BASE_PARAMS,
      type: ReportType.ALERTING,
    });
    def.update({ name: 'Renamed' });
    expect(def.getType()).toBe(ReportType.ALERTING);
  });

  it('should update multiple fields at once', () => {
    const def = ReportDefinition.create(BASE_PARAMS);
    def.update({
      type: ReportType.EXECUTIVE,
      schedule: ReportSchedule.DAILY,
      recipients: ['cto@example.com'],
    });
    expect(def.getType()).toBe(ReportType.EXECUTIVE);
    expect(def.getSchedule()).toBe(ReportSchedule.DAILY);
    expect(def.getRecipients()).toEqual(['cto@example.com']);
  });
});

describe('ReportDefinition enable / disable', () => {
  it('should disable an enabled definition', () => {
    const def = ReportDefinition.create(BASE_PARAMS);
    expect(def.isEnabled()).toBe(true);
    def.disable();
    expect(def.isEnabled()).toBe(false);
  });

  it('should re-enable a disabled definition', () => {
    const def = ReportDefinition.create(BASE_PARAMS);
    def.disable();
    def.enable();
    expect(def.isEnabled()).toBe(true);
  });
});

describe('ReportDefinition.addRecipient / removeRecipient', () => {
  it('should add a new recipient', () => {
    const def = ReportDefinition.create(BASE_PARAMS);
    def.addRecipient('alice@example.com');
    expect(def.getRecipients()).toContain('alice@example.com');
  });

  it('should not add a duplicate recipient', () => {
    const def = ReportDefinition.create({ ...BASE_PARAMS, recipients: ['alice@example.com'] });
    def.addRecipient('alice@example.com');
    expect(def.getRecipients().filter((r) => r === 'alice@example.com')).toHaveLength(1);
  });

  it('should remove an existing recipient', () => {
    const def = ReportDefinition.create({ ...BASE_PARAMS, recipients: ['bob@example.com'] });
    def.removeRecipient('bob@example.com');
    expect(def.getRecipients()).not.toContain('bob@example.com');
  });

  it('should be a no-op when removing a recipient not in the list', () => {
    const def = ReportDefinition.create(BASE_PARAMS);
    expect(() => def.removeRecipient('nobody@example.com')).not.toThrow();
    expect(def.getRecipients()).toHaveLength(0);
  });
});

describe('ReportDefinition.recordGeneration / clearEvents', () => {
  it('should push a ReportGeneratedEvent onto domainEvents', () => {
    const def = ReportDefinition.create(BASE_PARAMS);
    const start = new Date('2025-07-01T00:00:00Z');
    const end = new Date('2025-07-02T00:00:00Z');
    def.recordGeneration('exec-1', start, end, 1500);
    expect(def.domainEvents).toHaveLength(1);
  });

  it('clearEvents should empty the domainEvents array', () => {
    const def = ReportDefinition.create(BASE_PARAMS);
    def.recordGeneration('exec-1', new Date(), new Date(), 100);
    def.clearEvents();
    expect(def.domainEvents).toHaveLength(0);
  });

  it('domainEvents getter should return a copy (mutation does not affect internal state)', () => {
    const def = ReportDefinition.create(BASE_PARAMS);
    def.recordGeneration('exec-1', new Date(), new Date(), 100);
    const events = def.domainEvents;
    events.pop();
    expect(def.domainEvents).toHaveLength(1);
  });
});

describe('ReportDefinition defensive copies', () => {
  it('getSections should return a copy — mutations do not affect aggregate', () => {
    const sections = [{ type: 'cpu', enabled: true, title: 'CPU' }];
    const def = ReportDefinition.create({ ...BASE_PARAMS, sections });
    const copy = def.getSections();
    copy.pop();
    expect(def.getSections()).toHaveLength(1);
  });

  it('getRecipients should return a copy', () => {
    const def = ReportDefinition.create({ ...BASE_PARAMS, recipients: ['a@b.com'] });
    const copy = def.getRecipients();
    copy.pop();
    expect(def.getRecipients()).toHaveLength(1);
  });

  it('getFilters should return a shallow copy', () => {
    const filters = { env: 'production' };
    const def = ReportDefinition.create({ ...BASE_PARAMS, filters });
    const copy = def.getFilters();
    (copy as Record<string, unknown>)['extra'] = 'injected';
    expect(def.getFilters()).not.toHaveProperty('extra');
  });
});
