import { Dashboard } from '../domain/aggregates/Dashboard';

describe('Dashboard aggregate', () => {
  const baseParams = {
    organizationId: 'org-001',
    name: 'Infrastructure Overview',
    createdBy: 'user-001',
  };

  describe('create()', () => {
    it('should create a dashboard with required fields', () => {
      // Arrange & Act
      const dashboard = Dashboard.create(baseParams);

      // Assert
      expect(dashboard.name).toBe('Infrastructure Overview');
      expect(dashboard.organizationId).toBe('org-001');
      expect(dashboard.isPublic).toBe(false);
    });

    it('should set version to 1 on creation', () => {
      const dashboard = Dashboard.create(baseParams);
      expect(dashboard.version).toBe(1);
    });

    it('should emit a DashboardCreated domain event', () => {
      const dashboard = Dashboard.create(baseParams);
      const events = dashboard.pullDomainEvents();
      expect(events).toHaveLength(1);
      expect(events[0].constructor.name).toBe('DashboardCreatedEvent');
    });

    it('should default tags to empty array', () => {
      const dashboard = Dashboard.create(baseParams);
      expect(dashboard.tags).toEqual([]);
    });

    it('should allow optional description', () => {
      const dashboard = Dashboard.create({
        ...baseParams,
        description: 'Overview of all infra metrics',
      });
      expect(dashboard.description).toBe('Overview of all infra metrics');
    });
  });

  describe('update()', () => {
    it('should increment version on update', () => {
      const dashboard = Dashboard.create(baseParams);
      dashboard.update({ name: 'Updated Name' });
      expect(dashboard.version).toBe(2);
    });

    it('should emit a DashboardUpdated event on update', () => {
      const dashboard = Dashboard.create(baseParams);
      dashboard.pullDomainEvents(); // clear creation event
      dashboard.update({ name: 'Updated Name' });
      const events = dashboard.pullDomainEvents();
      expect(events).toHaveLength(1);
      expect(events[0].constructor.name).toBe('DashboardUpdatedEvent');
    });
  });

  describe('pullDomainEvents()', () => {
    it('should clear events after pulling', () => {
      const dashboard = Dashboard.create(baseParams);
      dashboard.pullDomainEvents();
      expect(dashboard.pullDomainEvents()).toHaveLength(0);
    });
  });
});
