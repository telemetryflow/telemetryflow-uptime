import 'reflect-metadata';
import {
  StatusPage,
  OverallStatus,
  StatusPageMonitorConfig,
} from '../domain/aggregates/StatusPage';

const ORG_ID = 'org-00000000-0000-0000-0000-000000000001';

function makeCreateProps(overrides: Record<string, unknown> = {}) {
  return {
    id: 'sp-00000000-0000-0000-0000-000000000001',
    title: 'TelemetryFlow Status',
    slug: 'telemetryflow',
    isPublic: true,
    organizationId: ORG_ID,
    ...overrides,
  };
}

describe('StatusPage aggregate — create', () => {
  it('creates a status page with UNKNOWN overall status and empty monitors', () => {
    const page = StatusPage.create(makeCreateProps());

    expect(page.id).toBe('sp-00000000-0000-0000-0000-000000000001');
    expect(page.title).toBe('TelemetryFlow Status');
    expect(page.slug).toBe('telemetryflow');
    expect(page.isPublic).toBe(true);
    expect(page.overallStatus).toBe(OverallStatus.UNKNOWN);
    expect(page.monitors).toEqual([]);
    expect(page.organizationId).toBe(ORG_ID);
    expect(page.createdAt).toBeInstanceOf(Date);
    expect(page.updatedAt).toBeInstanceOf(Date);
  });

  it('creates with default display config', () => {
    const page = StatusPage.create(makeCreateProps());

    expect(page.display.showUptimePercentage).toBe(true);
    expect(page.display.showResponseTime).toBe(true);
    expect(page.display.showIncidentHistory).toBe(true);
    expect(page.display.allowSubscriptions).toBe(true);
    expect(page.display.historyDays).toBe(90);
    expect(page.display.uptimeRanges).toEqual(['24h', '7d', '30d', '90d']);
  });

  it('creates with default branding color', () => {
    const page = StatusPage.create(makeCreateProps());
    expect(page.branding.brandColor).toBe('#10B981');
  });

  it('accepts custom branding overrides', () => {
    const page = StatusPage.create(
      makeCreateProps({ branding: { brandColor: '#6366F1', logoUrl: 'https://example.com/logo.png' } }),
    );

    expect(page.branding.brandColor).toBe('#6366F1');
    expect(page.branding.logoUrl).toBe('https://example.com/logo.png');
  });

  it('accepts custom display overrides', () => {
    const page = StatusPage.create(
      makeCreateProps({ display: { historyDays: 30, allowSubscriptions: false } }),
    );

    expect(page.display.historyDays).toBe(30);
    expect(page.display.allowSubscriptions).toBe(false);
    // Defaults still applied for non-overridden fields
    expect(page.display.showUptimePercentage).toBe(true);
  });
});

describe('StatusPage aggregate — reconstitute', () => {
  it('reconstitutes without altering props', () => {
    const now = new Date();
    const page = StatusPage.reconstitute({
      id: 'sp-r',
      title: 'Reconstituted Page',
      slug: 'reconstituted',
      isPublic: false,
      overallStatus: OverallStatus.OPERATIONAL,
      branding: { brandColor: '#fff' },
      display: {
        showUptimePercentage: true,
        showResponseTime: true,
        showIncidentHistory: true,
        showMaintenanceSchedule: true,
        allowSubscriptions: true,
        showLegend: true,
        uptimeRanges: ['24h'],
        historyDays: 90,
      },
      monitors: [],
      organizationId: ORG_ID,
      createdAt: now,
      updatedAt: now,
    });

    expect(page.overallStatus).toBe(OverallStatus.OPERATIONAL);
    expect(page.isPublic).toBe(false);
    expect(page.createdAt).toBe(now);
  });
});

describe('StatusPage aggregate — business methods', () => {
  function makePage(status: OverallStatus) {
    const now = new Date();
    return StatusPage.reconstitute({
      id: 'sp-biz',
      title: 'Biz Page',
      slug: 'biz',
      isPublic: true,
      overallStatus: status,
      branding: { brandColor: '#10B981' },
      display: {
        showUptimePercentage: true,
        showResponseTime: true,
        showIncidentHistory: true,
        showMaintenanceSchedule: true,
        allowSubscriptions: true,
        showLegend: true,
        uptimeRanges: ['24h', '7d', '30d', '90d'],
        historyDays: 90,
      },
      monitors: [],
      organizationId: ORG_ID,
      createdAt: now,
      updatedAt: now,
    });
  }

  it('isOperational() returns true when status is OPERATIONAL', () => {
    expect(makePage(OverallStatus.OPERATIONAL).isOperational()).toBe(true);
    expect(makePage(OverallStatus.DEGRADED_PERFORMANCE).isOperational()).toBe(false);
  });

  it('hasIncident() returns true for PARTIAL_OUTAGE and MAJOR_OUTAGE', () => {
    expect(makePage(OverallStatus.PARTIAL_OUTAGE).hasIncident()).toBe(true);
    expect(makePage(OverallStatus.MAJOR_OUTAGE).hasIncident()).toBe(true);
    expect(makePage(OverallStatus.OPERATIONAL).hasIncident()).toBe(false);
  });

  it('hasDegradedPerformance() detects degraded status', () => {
    expect(makePage(OverallStatus.DEGRADED_PERFORMANCE).hasDegradedPerformance()).toBe(true);
    expect(makePage(OverallStatus.OPERATIONAL).hasDegradedPerformance()).toBe(false);
  });

  it('isUnderMaintenance() detects maintenance status', () => {
    expect(makePage(OverallStatus.MAINTENANCE).isUnderMaintenance()).toBe(true);
    expect(makePage(OverallStatus.OPERATIONAL).isUnderMaintenance()).toBe(false);
  });

  it('getPublicUrl() returns slug path when no custom domain', () => {
    const page = makePage(OverallStatus.OPERATIONAL);
    expect(page.getPublicUrl()).toBe('/status/biz');
  });

  it('getPublicUrl() returns custom domain when verified', () => {
    const now = new Date();
    const page = StatusPage.reconstitute({
      id: 'sp-custom',
      title: 'Custom Domain Page',
      slug: 'custom',
      isPublic: true,
      overallStatus: OverallStatus.OPERATIONAL,
      branding: {},
      display: {
        showUptimePercentage: true,
        showResponseTime: true,
        showIncidentHistory: true,
        showMaintenanceSchedule: true,
        allowSubscriptions: true,
        showLegend: true,
        uptimeRanges: ['24h'],
        historyDays: 90,
      },
      monitors: [],
      customDomain: { domain: 'status.example.com', verified: true, sslEnabled: true },
      organizationId: ORG_ID,
      createdAt: now,
      updatedAt: now,
    });

    expect(page.getPublicUrl()).toBe('https://status.example.com');
  });
});

describe('StatusPage aggregate — monitor management', () => {
  function makePageWithMonitors(monitors: StatusPageMonitorConfig[]) {
    const now = new Date();
    return StatusPage.reconstitute({
      id: 'sp-mon',
      title: 'Monitor Page',
      slug: 'monitors',
      isPublic: true,
      overallStatus: OverallStatus.OPERATIONAL,
      branding: {},
      display: {
        showUptimePercentage: true,
        showResponseTime: true,
        showIncidentHistory: true,
        showMaintenanceSchedule: true,
        allowSubscriptions: true,
        showLegend: true,
        uptimeRanges: ['24h'],
        historyDays: 90,
      },
      monitors,
      organizationId: ORG_ID,
      createdAt: now,
      updatedAt: now,
    });
  }

  it('hasMonitor() returns true for monitored IDs', () => {
    const page = makePageWithMonitors([
      { monitorId: 'mon-1', displayOrder: 0, isVisible: true },
      { monitorId: 'mon-2', displayOrder: 1, isVisible: false },
    ]);

    expect(page.hasMonitor('mon-1')).toBe(true);
    expect(page.hasMonitor('mon-3')).toBe(false);
  });

  it('getVisibleMonitors() returns only visible monitors sorted by displayOrder', () => {
    const page = makePageWithMonitors([
      { monitorId: 'mon-c', displayOrder: 2, isVisible: true },
      { monitorId: 'mon-a', displayOrder: 0, isVisible: true },
      { monitorId: 'mon-b', displayOrder: 1, isVisible: false },
    ]);

    const visible = page.getVisibleMonitors();
    expect(visible).toHaveLength(2);
    expect(visible[0].monitorId).toBe('mon-a');
    expect(visible[1].monitorId).toBe('mon-c');
  });

  it('getMonitorGroups() returns unique group names', () => {
    const page = makePageWithMonitors([
      { monitorId: 'mon-1', displayOrder: 0, isVisible: true, groupName: 'APIs' },
      { monitorId: 'mon-2', displayOrder: 1, isVisible: true, groupName: 'Databases' },
      { monitorId: 'mon-3', displayOrder: 2, isVisible: true, groupName: 'APIs' },
    ]);

    const groups = page.getMonitorGroups();
    expect(groups).toHaveLength(2);
    expect(groups).toContain('APIs');
    expect(groups).toContain('Databases');
  });
});

describe('StatusPage aggregate — mutations', () => {
  function makeOperationalPage() {
    const now = new Date();
    return StatusPage.reconstitute({
      id: 'sp-mut',
      title: 'Mutable Page',
      slug: 'mutable',
      isPublic: true,
      overallStatus: OverallStatus.OPERATIONAL,
      branding: { brandColor: '#10B981' },
      display: {
        showUptimePercentage: true,
        showResponseTime: true,
        showIncidentHistory: true,
        showMaintenanceSchedule: true,
        allowSubscriptions: true,
        showLegend: true,
        uptimeRanges: ['24h'],
        historyDays: 90,
      },
      monitors: [],
      organizationId: ORG_ID,
      createdAt: now,
      updatedAt: now,
    });
  }

  it('update() changes title and description', () => {
    const page = makeOperationalPage();
    page.update({ title: 'New Title', description: 'New desc' });
    expect(page.title).toBe('New Title');
    expect(page.description).toBe('New desc');
  });

  it('updateSlug() normalizes slug to lowercase with dashes', () => {
    const page = makeOperationalPage();
    page.updateSlug('My Status Page');
    expect(page.slug).toBe('my-status-page');
  });

  it('updateBranding() merges brand overrides', () => {
    const page = makeOperationalPage();
    page.updateBranding({ brandColor: '#FF0000', logoUrl: 'https://logo.png' });
    expect(page.branding.brandColor).toBe('#FF0000');
    expect(page.branding.logoUrl).toBe('https://logo.png');
  });
});
