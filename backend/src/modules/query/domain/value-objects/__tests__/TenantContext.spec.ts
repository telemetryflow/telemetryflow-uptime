import { TenantContext } from '../TenantContext';

describe('TenantContext', () => {
  describe('create', () => {
    it('should create with only organizationId', () => {
      // Arrange
      const props = { organizationId: 'org-123' };

      // Act
      const ctx = TenantContext.create(props);

      // Assert
      expect(ctx.organizationId).toBe('org-123');
      expect(ctx.workspaceId).toBeUndefined();
      expect(ctx.tenantId).toBeUndefined();
    });

    it('should create with organizationId, workspaceId, and tenantId', () => {
      // Arrange
      const props = {
        organizationId: 'org-123',
        workspaceId: 'ws-456',
        tenantId: 'tenant-789',
      };

      // Act
      const ctx = TenantContext.create(props);

      // Assert
      expect(ctx.organizationId).toBe('org-123');
      expect(ctx.workspaceId).toBe('ws-456');
      expect(ctx.tenantId).toBe('tenant-789');
    });

    it('should throw when organizationId is empty string', () => {
      expect(() => TenantContext.create({ organizationId: '' })).toThrow('organizationId is required');
    });

    it('should throw when organizationId is missing (falsy)', () => {
      expect(() => TenantContext.create({ organizationId: undefined as any })).toThrow();
    });
  });

  describe('toFilter', () => {
    it('should return only organizationId when workspace and tenant are absent', () => {
      const ctx = TenantContext.create({ organizationId: 'org-123' });
      const filter = ctx.toFilter();

      expect(filter).toEqual({ organizationId: 'org-123' });
      expect(filter.workspaceId).toBeUndefined();
      expect(filter.tenantId).toBeUndefined();
    });

    it('should include workspaceId in filter when provided', () => {
      const ctx = TenantContext.create({ organizationId: 'org-123', workspaceId: 'ws-456' });
      const filter = ctx.toFilter();

      expect(filter.workspaceId).toBe('ws-456');
    });

    it('should include tenantId in filter when provided', () => {
      const ctx = TenantContext.create({ organizationId: 'org-123', tenantId: 'tenant-789' });
      const filter = ctx.toFilter();

      expect(filter.tenantId).toBe('tenant-789');
    });

    it('should be an immutable snapshot (new object each call)', () => {
      const ctx = TenantContext.create({ organizationId: 'org-123' });
      const f1 = ctx.toFilter();
      const f2 = ctx.toFilter();

      expect(f1).not.toBe(f2);
    });
  });

  describe('toClickHouseParams', () => {
    it('should return only organizationId when workspace and tenant are absent', () => {
      const ctx = TenantContext.create({ organizationId: 'org-123' });
      const params = ctx.toClickHouseParams();

      expect(params).toEqual({ organizationId: 'org-123' });
    });

    it('should include workspaceId and tenantId when provided', () => {
      const ctx = TenantContext.create({
        organizationId: 'org-123',
        workspaceId: 'ws-456',
        tenantId: 'tenant-789',
      });
      const params = ctx.toClickHouseParams();

      expect(params.workspaceId).toBe('ws-456');
      expect(params.tenantId).toBe('tenant-789');
    });
  });

  describe('toClickHouseConditions', () => {
    it('should include organization_id condition always', () => {
      const ctx = TenantContext.create({ organizationId: 'org-123' });
      const conditions = ctx.toClickHouseConditions();

      expect(conditions).toContain('organization_id = {organizationId:String}');
    });

    it('should add workspace_id condition when workspaceId is set', () => {
      const ctx = TenantContext.create({ organizationId: 'org-123', workspaceId: 'ws-456' });
      const conditions = ctx.toClickHouseConditions();

      expect(conditions).toContain('workspace_id = {workspaceId:String}');
      expect(conditions.length).toBe(2);
    });

    it('should add tenant_id condition when tenantId is set', () => {
      const ctx = TenantContext.create({
        organizationId: 'org-123',
        workspaceId: 'ws-456',
        tenantId: 'tenant-789',
      });
      const conditions = ctx.toClickHouseConditions();

      expect(conditions).toContain('tenant_id = {tenantId:String}');
      expect(conditions.length).toBe(3);
    });

    it('should return exactly one condition when only organizationId is set', () => {
      const ctx = TenantContext.create({ organizationId: 'org-123' });
      expect(ctx.toClickHouseConditions().length).toBe(1);
    });
  });

  describe('toJSON', () => {
    it('should serialize all fields including undefined optional ones', () => {
      const ctx = TenantContext.create({ organizationId: 'org-123' });
      const json = ctx.toJSON();

      expect(json.organizationId).toBe('org-123');
      expect(json.workspaceId).toBeUndefined();
      expect(json.tenantId).toBeUndefined();
    });

    it('should serialize workspaceId and tenantId when set', () => {
      const ctx = TenantContext.create({
        organizationId: 'org-123',
        workspaceId: 'ws-456',
        tenantId: 'tenant-789',
      });
      const json = ctx.toJSON();

      expect(json.workspaceId).toBe('ws-456');
      expect(json.tenantId).toBe('tenant-789');
    });
  });
});
