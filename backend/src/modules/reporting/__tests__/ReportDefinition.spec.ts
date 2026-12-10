import { ReportDefinition } from '../domain/aggregates/ReportDefinition';
import { ReportType } from '../domain/value-objects/ReportType';
import { ReportSchedule, ReportFormat } from '../domain/value-objects/ReportSchedule';

describe('ReportDefinition aggregate', () => {
  const baseParams = {
    organizationId: 'org-001',
    name: 'Weekly Utilization Report',
    createdBy: 'user-001',
  };

  describe('create()', () => {
    it('should create a report definition with required fields', () => {
      // Arrange & Act
      const report = ReportDefinition.create(baseParams);

      // Assert
      expect(report.getName()).toBe('Weekly Utilization Report');
      expect(report.getOrganizationId()).toBe('org-001');
    });

    it('should generate a UUID id on creation', () => {
      const report = ReportDefinition.create(baseParams);
      expect(report.getId()).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
      );
    });

    it('should be enabled by default', () => {
      const report = ReportDefinition.create(baseParams);
      expect(report.isEnabled()).toBe(true);
    });

    it('should default schedule to ON_DEMAND', () => {
      const report = ReportDefinition.create(baseParams);
      expect(report.getSchedule()).toBe(ReportSchedule.ON_DEMAND);
    });

    it('should default format to JSON', () => {
      const report = ReportDefinition.create(baseParams);
      expect(report.getFormat()).toBe(ReportFormat.JSON);
    });

    it('should allow specifying type and schedule', () => {
      const report = ReportDefinition.create({
        ...baseParams,
        type: ReportType.RELIABILITY,
        schedule: ReportSchedule.WEEKLY,
      });
      expect(report.getType()).toBe(ReportType.RELIABILITY);
      expect(report.getSchedule()).toBe(ReportSchedule.WEEKLY);
    });
  });

  describe('disable()', () => {
    it('should set enabled to false', () => {
      const report = ReportDefinition.create(baseParams);
      report.disable();
      expect(report.isEnabled()).toBe(false);
    });
  });

  describe('update()', () => {
    it('should update name and description', () => {
      const report = ReportDefinition.create(baseParams);
      report.update({ name: 'Updated Report Name', description: 'New desc' });
      expect(report.getName()).toBe('Updated Report Name');
    });
  });
});
