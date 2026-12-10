import 'reflect-metadata';
import {
  Incident,
  IncidentImpact,
  IncidentStatus,
} from '../domain/aggregates/Incident';

const ORG_ID = 'org-00000000-0000-0000-0000-000000000001';
const PAGE_ID = 'sp-00000000-0000-0000-0000-000000000001';

function makeCreateProps(overrides: Record<string, unknown> = {}) {
  return {
    id: 'inc-00000000-0000-0000-0000-000000000001',
    statusPageId: PAGE_ID,
    title: 'API Latency Degradation',
    impact: IncidentImpact.MINOR,
    status: IncidentStatus.INVESTIGATING,
    affectedMonitorIds: [],
    isScheduledMaintenance: false,
    organizationId: ORG_ID,
    ...overrides,
  };
}

describe('Incident aggregate — create', () => {
  it('creates an incident with empty updates and auto startedAt', () => {
    const before = Date.now();
    const incident = Incident.create(makeCreateProps());
    const after = Date.now();

    expect(incident.id).toBe('inc-00000000-0000-0000-0000-000000000001');
    expect(incident.title).toBe('API Latency Degradation');
    expect(incident.impact).toBe(IncidentImpact.MINOR);
    expect(incident.status).toBe(IncidentStatus.INVESTIGATING);
    expect(incident.updates).toEqual([]);
    expect(incident.isScheduledMaintenance).toBe(false);
    expect(incident.startedAt.getTime()).toBeGreaterThanOrEqual(before);
    expect(incident.startedAt.getTime()).toBeLessThanOrEqual(after + 5);
    expect(incident.resolvedAt).toBeUndefined();
  });

  it('creates with custom startedAt', () => {
    const startedAt = new Date('2026-01-01T12:00:00Z');
    const incident = Incident.create(makeCreateProps({ startedAt }));
    expect(incident.startedAt).toEqual(startedAt);
  });

  it('creates maintenance incident with scheduled flag', () => {
    const incident = Incident.create(
      makeCreateProps({ isScheduledMaintenance: true, status: IncidentStatus.SCHEDULED }),
    );
    expect(incident.isScheduledMaintenance).toBe(true);
    expect(incident.isMaintenance()).toBe(true);
  });

  it('creates with affected monitor IDs', () => {
    const incident = Incident.create(
      makeCreateProps({ affectedMonitorIds: ['mon-1', 'mon-2'] }),
    );
    expect(incident.affectedMonitorIds).toEqual(['mon-1', 'mon-2']);
  });
});

describe('Incident aggregate — status transitions', () => {
  it('updateStatus() adds update to history and changes status', () => {
    const incident = Incident.create(makeCreateProps());

    incident.updateStatus(IncidentStatus.IDENTIFIED, 'Root cause found', 'admin@example.com');

    expect(incident.status).toBe(IncidentStatus.IDENTIFIED);
    expect(incident.updates).toHaveLength(1);
    expect(incident.updates[0].status).toBe(IncidentStatus.IDENTIFIED);
    expect(incident.updates[0].message).toBe('Root cause found');
    expect(incident.updates[0].createdBy).toBe('admin@example.com');
  });

  it('RESOLVED status sets resolvedAt', () => {
    const incident = Incident.create(makeCreateProps());
    const before = Date.now();
    incident.updateStatus(IncidentStatus.RESOLVED, 'Issue fixed');
    const after = Date.now();

    expect(incident.resolvedAt).toBeInstanceOf(Date);
    expect(incident.resolvedAt!.getTime()).toBeGreaterThanOrEqual(before);
    expect(incident.resolvedAt!.getTime()).toBeLessThanOrEqual(after + 5);
    expect(incident.isResolved()).toBe(true);
    expect(incident.isActive()).toBe(false);
  });

  it('COMPLETED status also sets resolvedAt', () => {
    const incident = Incident.create(makeCreateProps({ isScheduledMaintenance: true }));
    incident.updateStatus(IncidentStatus.COMPLETED, 'Maintenance complete');

    expect(incident.resolvedAt).toBeInstanceOf(Date);
    expect(incident.isResolved()).toBe(true);
  });

  it('multiple status updates accumulate in history', () => {
    const incident = Incident.create(makeCreateProps());

    incident.updateStatus(IncidentStatus.IDENTIFIED, 'Root cause identified');
    incident.updateStatus(IncidentStatus.MONITORING, 'Fix deployed, monitoring');
    incident.updateStatus(IncidentStatus.RESOLVED, 'All systems normal');

    expect(incident.updates).toHaveLength(3);
    expect(incident.getLatestUpdate()?.status).toBe(IncidentStatus.RESOLVED);
  });

  it('INVESTIGATING status keeps incident active', () => {
    const incident = Incident.create(makeCreateProps());
    expect(incident.isActive()).toBe(true);
    expect(incident.isResolved()).toBe(false);
  });
});

describe('Incident aggregate — business methods', () => {
  it('isActive() returns false for RESOLVED', () => {
    const incident = Incident.create(makeCreateProps({ status: IncidentStatus.RESOLVED }));
    // Manually set resolved
    const i = Incident.reconstitute({
      id: 'inc-r',
      statusPageId: PAGE_ID,
      title: 'Resolved',
      impact: IncidentImpact.MAJOR,
      status: IncidentStatus.RESOLVED,
      affectedMonitorIds: [],
      updates: [],
      isScheduledMaintenance: false,
      startedAt: new Date(),
      resolvedAt: new Date(),
      organizationId: ORG_ID,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    expect(i.isActive()).toBe(false);
    expect(i.isResolved()).toBe(true);
  });

  it('affectsMonitor() correctly identifies affected monitor IDs', () => {
    const incident = Incident.create(
      makeCreateProps({ affectedMonitorIds: ['mon-a', 'mon-b'] }),
    );
    expect(incident.affectsMonitor('mon-a')).toBe(true);
    expect(incident.affectsMonitor('mon-z')).toBe(false);
  });

  it('getDurationMinutes() calculates time between startedAt and resolvedAt', () => {
    const startedAt = new Date('2026-01-01T10:00:00Z');
    const resolvedAt = new Date('2026-01-01T10:45:00Z');
    const incident = Incident.reconstitute({
      id: 'inc-dur',
      statusPageId: PAGE_ID,
      title: 'Duration test',
      impact: IncidentImpact.MAJOR,
      status: IncidentStatus.RESOLVED,
      affectedMonitorIds: [],
      updates: [],
      isScheduledMaintenance: false,
      startedAt,
      resolvedAt,
      organizationId: ORG_ID,
      createdAt: startedAt,
      updatedAt: resolvedAt,
    });

    expect(incident.getDurationMinutes()).toBe(45);
  });

  it('getLatestUpdate() returns undefined when no updates', () => {
    const incident = Incident.create(makeCreateProps());
    expect(incident.getLatestUpdate()).toBeUndefined();
  });
});

describe('Incident aggregate — mutations', () => {
  it('addAffectedMonitor() adds monitor ID if not already present', () => {
    const incident = Incident.create(makeCreateProps());
    incident.addAffectedMonitor('mon-x');
    incident.addAffectedMonitor('mon-x'); // duplicate

    expect(incident.affectedMonitorIds).toEqual(['mon-x']);
  });

  it('removeAffectedMonitor() removes existing monitor ID', () => {
    const incident = Incident.create(
      makeCreateProps({ affectedMonitorIds: ['mon-a', 'mon-b'] }),
    );
    incident.removeAffectedMonitor('mon-a');

    expect(incident.affectedMonitorIds).toEqual(['mon-b']);
  });

  it('setSchedule() sets maintenance schedule and SCHEDULED status', () => {
    const incident = Incident.create(makeCreateProps());
    const start = new Date('2026-02-01T02:00:00Z');
    const end = new Date('2026-02-01T04:00:00Z');

    incident.setSchedule(start, end);

    expect(incident.scheduledStartAt).toEqual(start);
    expect(incident.scheduledEndAt).toEqual(end);
    expect(incident.isScheduledMaintenance).toBe(true);
    expect(incident.status).toBe(IncidentStatus.SCHEDULED);
  });

  it('startMaintenance() changes status to IN_PROGRESS for scheduled incidents', () => {
    const incident = Incident.create(
      makeCreateProps({ isScheduledMaintenance: true, status: IncidentStatus.SCHEDULED }),
    );
    incident.startMaintenance();
    expect(incident.status).toBe(IncidentStatus.IN_PROGRESS);
  });

  it('update() changes title and impact', () => {
    const incident = Incident.create(makeCreateProps());
    incident.update({ title: 'Updated Title', impact: IncidentImpact.CRITICAL });
    expect(incident.title).toBe('Updated Title');
    expect(incident.impact).toBe(IncidentImpact.CRITICAL);
  });
});
