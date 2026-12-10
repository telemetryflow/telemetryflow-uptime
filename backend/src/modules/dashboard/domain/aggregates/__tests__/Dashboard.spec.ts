import { Dashboard, DashboardLayout } from '../Dashboard';
import { DashboardId } from '../../value-objects/DashboardId';
import { DashboardLayoutType, WidgetType, DataSourceType, WidgetConfigProps } from '../../value-objects/WidgetConfig';
import { VariableType } from '../../value-objects/DashboardVariable';

const BASE_PARAMS = {
  organizationId: 'org-1',
  name: 'Test Dashboard',
  createdBy: 'user-1',
};

const WIDGET_PROPS: WidgetConfigProps = {
  id: 'w1',
  type: WidgetType.TIMESERIES,
  title: 'CPU',
  queries: [{ dataSource: DataSourceType.METRICS, query: 'cpu_total' }],
  position: { x: 0, y: 0, w: 6, h: 4 },
};

describe('Dashboard', () => {
  describe('create()', () => {
    it('should create with required params and produce a non-empty ID', () => {
      const dashboard = Dashboard.create(BASE_PARAMS);
      expect(dashboard.getId()).toBeTruthy();
      expect(dashboard.getName()).toBe('Test Dashboard');
      expect(dashboard.getOrganizationId()).toBe('org-1');
      expect(dashboard.getCreatedBy()).toBe('user-1');
    });

    it('should default version to 1', () => {
      const dashboard = Dashboard.create(BASE_PARAMS);
      expect(dashboard.getVersion()).toBe(1);
    });

    it('should default isPublic and isFavorite to false', () => {
      const dashboard = Dashboard.create(BASE_PARAMS);
      expect(dashboard.isPublic()).toBe(false);
      expect(dashboard.isFavorite()).toBe(false);
    });

    it('should default timeRange to now-1h / now', () => {
      const dashboard = Dashboard.create(BASE_PARAMS);
      expect(dashboard.getTimeRange()).toEqual({ from: 'now-1h', to: 'now' });
    });

    it('should default layout to GRID with 24 columns', () => {
      const dashboard = Dashboard.create(BASE_PARAMS);
      expect(dashboard.getLayout()).toEqual({
        type: DashboardLayoutType.GRID,
        columns: 24,
      });
    });

    it('should emit exactly one DashboardCreatedEvent', () => {
      const dashboard = Dashboard.create(BASE_PARAMS);
      expect(dashboard.domainEvents).toHaveLength(1);
    });

    it('should map widgets and variables on creation', () => {
      const dashboard = Dashboard.create({
        ...BASE_PARAMS,
        widgets: [WIDGET_PROPS],
        variables: [{ name: 'env', type: VariableType.CUSTOM }],
      });
      expect(dashboard.getWidgets()).toHaveLength(1);
      expect(dashboard.getWidgets()[0].title).toBe('CPU');
      expect(dashboard.getVariables()).toHaveLength(1);
    });
  });

  describe('reconstitute()', () => {
    it('should reconstitute without emitting domain events', () => {
      const id = DashboardId.fromString('dash-001');
      const dashboard = Dashboard.reconstitute({
        id,
        organizationId: 'org-1',
        name: 'Persisted Dashboard',
        layout: { type: DashboardLayoutType.GRID, columns: 12 },
        widgets: [],
        variables: [],
        timeRange: { from: 'now-3h', to: 'now' },
        refreshInterval: 60,
        tags: ['infra'],
        isPublic: false,
        isFavorite: true,
        version: 5,
        createdBy: 'user-2',
        createdAt: new Date('2024-01-01'),
        updatedAt: new Date('2024-06-01'),
      });
      expect(dashboard.domainEvents).toHaveLength(0);
      expect(dashboard.getName()).toBe('Persisted Dashboard');
      expect(dashboard.getVersion()).toBe(5);
      expect(dashboard.isFavorite()).toBe(true);
    });
  });

  describe('update()', () => {
    it('should update name and increment version', () => {
      const dashboard = Dashboard.create(BASE_PARAMS);
      dashboard.clearEvents();
      const prevVersion = dashboard.getVersion();
      dashboard.update({ name: 'Renamed' }, 'user-2');
      expect(dashboard.getName()).toBe('Renamed');
      expect(dashboard.getVersion()).toBe(prevVersion + 1);
    });

    it('should emit DashboardUpdatedEvent when at least one field changes', () => {
      const dashboard = Dashboard.create(BASE_PARAMS);
      dashboard.clearEvents();
      dashboard.update({ name: 'Changed' }, 'user-2');
      expect(dashboard.domainEvents).toHaveLength(1);
    });

    it('should not emit an event or increment version when no fields change', () => {
      const dashboard = Dashboard.create(BASE_PARAMS);
      dashboard.clearEvents();
      const prevVersion = dashboard.getVersion();
      dashboard.update({}, 'user-1');
      expect(dashboard.domainEvents).toHaveLength(0);
      expect(dashboard.getVersion()).toBe(prevVersion);
    });

    it('should update timeRange', () => {
      const dashboard = Dashboard.create(BASE_PARAMS);
      dashboard.update({ timeRange: { from: 'now-6h', to: 'now' } }, 'user-1');
      expect(dashboard.getTimeRange()).toEqual({ from: 'now-6h', to: 'now' });
    });

    it('should update tags', () => {
      const dashboard = Dashboard.create(BASE_PARAMS);
      dashboard.update({ tags: ['production', 'k8s'] }, 'user-1');
      expect(dashboard.getTags()).toEqual(['production', 'k8s']);
    });
  });

  describe('addWidget()', () => {
    it('should add a widget and increment version', () => {
      const dashboard = Dashboard.create(BASE_PARAMS);
      const prevVersion = dashboard.getVersion();
      dashboard.addWidget(WIDGET_PROPS);
      expect(dashboard.getWidgets()).toHaveLength(1);
      expect(dashboard.getVersion()).toBe(prevVersion + 1);
    });
  });

  describe('updateWidget()', () => {
    it('should update an existing widget by id', () => {
      const dashboard = Dashboard.create({ ...BASE_PARAMS, widgets: [WIDGET_PROPS] });
      dashboard.updateWidget('w1', { title: 'Updated CPU' });
      expect(dashboard.getWidgets()[0].title).toBe('Updated CPU');
    });

    it('should throw when the widget id does not exist', () => {
      const dashboard = Dashboard.create(BASE_PARAMS);
      expect(() => dashboard.updateWidget('nonexistent', { title: 'x' })).toThrow(
        'Widget not found: nonexistent',
      );
    });
  });

  describe('removeWidget()', () => {
    it('should remove a widget by id', () => {
      const dashboard = Dashboard.create({ ...BASE_PARAMS, widgets: [WIDGET_PROPS] });
      dashboard.removeWidget('w1');
      expect(dashboard.getWidgets()).toHaveLength(0);
    });

    it('should throw when the widget id does not exist', () => {
      const dashboard = Dashboard.create(BASE_PARAMS);
      expect(() => dashboard.removeWidget('ghost')).toThrow(
        'Widget not found: ghost',
      );
    });
  });

  describe('makePublic() / makePrivate()', () => {
    it('should make the dashboard public and return a token', () => {
      const dashboard = Dashboard.create(BASE_PARAMS);
      const token = dashboard.makePublic();
      expect(dashboard.isPublic()).toBe(true);
      expect(token).toBeTruthy();
      expect(dashboard.getPublicToken()).toBe(token);
    });

    it('should return the same token when already public', () => {
      const dashboard = Dashboard.create(BASE_PARAMS);
      const t1 = dashboard.makePublic();
      const t2 = dashboard.makePublic();
      expect(t1).toBe(t2);
    });

    it('should clear the public token on makePrivate()', () => {
      const dashboard = Dashboard.create(BASE_PARAMS);
      dashboard.makePublic();
      dashboard.makePrivate();
      expect(dashboard.isPublic()).toBe(false);
      expect(dashboard.getPublicToken()).toBeUndefined();
    });
  });

  describe('toggleFavorite()', () => {
    it('should toggle isFavorite from false to true', () => {
      const dashboard = Dashboard.create(BASE_PARAMS);
      expect(dashboard.isFavorite()).toBe(false);
      dashboard.toggleFavorite();
      expect(dashboard.isFavorite()).toBe(true);
    });

    it('should toggle isFavorite back to false on the second call', () => {
      const dashboard = Dashboard.create(BASE_PARAMS);
      dashboard.toggleFavorite();
      dashboard.toggleFavorite();
      expect(dashboard.isFavorite()).toBe(false);
    });
  });

  describe('generateExportToken() / regenerateExportToken() / revokeExportToken()', () => {
    it('should generate and store an export token', () => {
      const dashboard = Dashboard.create(BASE_PARAMS);
      const token = dashboard.generateExportToken();
      expect(token).toBeTruthy();
      expect(dashboard.getExportToken()).toBe(token);
    });

    it('should return the same token on repeated calls to generateExportToken()', () => {
      const dashboard = Dashboard.create(BASE_PARAMS);
      expect(dashboard.generateExportToken()).toBe(dashboard.generateExportToken());
    });

    it('should issue a different token on regenerateExportToken()', () => {
      const dashboard = Dashboard.create(BASE_PARAMS);
      const t1 = dashboard.generateExportToken();
      const t2 = dashboard.regenerateExportToken();
      expect(t1).not.toBe(t2);
    });

    it('should clear the export token on revokeExportToken()', () => {
      const dashboard = Dashboard.create(BASE_PARAMS);
      dashboard.generateExportToken();
      dashboard.revokeExportToken();
      expect(dashboard.getExportToken()).toBeUndefined();
    });
  });

  describe('clearEvents()', () => {
    it('should empty the domainEvents array', () => {
      const dashboard = Dashboard.create(BASE_PARAMS);
      expect(dashboard.domainEvents).toHaveLength(1);
      dashboard.clearEvents();
      expect(dashboard.domainEvents).toHaveLength(0);
    });
  });

  describe('domainEvents getter', () => {
    it('should return a copy so external mutation does not affect internal state', () => {
      const dashboard = Dashboard.create(BASE_PARAMS);
      const events = dashboard.domainEvents;
      events.splice(0, 1);
      expect(dashboard.domainEvents).toHaveLength(1);
    });
  });
});
