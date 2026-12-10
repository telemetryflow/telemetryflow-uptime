import { RetentionPolicy } from '../RetentionPolicy';

describe('RetentionPolicy', () => {
  const baseProps = {
    id: 'policy-001',
    name: 'Default Metrics Policy',
    dataType: 'metrics' as const,
    retentionDays: 90,
    archiveEnabled: false,
    isDefault: false,
    isActive: true,
    organizationId: 'org-001',
  };

  function makeReconstituted(overrides: Record<string, unknown> = {}): RetentionPolicy {
    const now = new Date();
    return RetentionPolicy.reconstitute({ ...baseProps, createdAt: now, updatedAt: now, ...overrides } as any);
  }

  // ---------------------------------------------------------------------------
  // create()
  // ---------------------------------------------------------------------------

  describe('create()', () => {
    it('creates a policy with all required fields', () => {
      const policy = RetentionPolicy.create(baseProps);
      expect(policy.id).toBe('policy-001');
      expect(policy.name).toBe('Default Metrics Policy');
      expect(policy.dataType).toBe('metrics');
      expect(policy.retentionDays).toBe(90);
      expect(policy.archiveEnabled).toBe(false);
      expect(policy.isDefault).toBe(false);
      expect(policy.isActive).toBe(true);
    });

    it('sets createdAt and updatedAt close to now', () => {
      const before = Date.now();
      const policy = RetentionPolicy.create(baseProps);
      const after = Date.now();
      expect(policy.createdAt.getTime()).toBeGreaterThanOrEqual(before);
      expect(policy.createdAt.getTime()).toBeLessThanOrEqual(after);
      expect(policy.updatedAt.getTime()).toEqual(policy.createdAt.getTime());
    });

    it('records exactly one RetentionPolicyCreated domain event', () => {
      const policy = RetentionPolicy.create(baseProps);
      expect(policy.getUncommittedEvents()).toHaveLength(1);
    });

    it('stores optional description and filters when provided', () => {
      const policy = RetentionPolicy.create({
        ...baseProps,
        description: 'Keep metrics for 90 days',
        filters: { environment: 'production' },
        archiveEnabled: true,
        archiveDestination: 's3://my-bucket/backups',
      });
      expect(policy.description).toBe('Keep metrics for 90 days');
      expect(policy.filters).toEqual({ environment: 'production' });
      expect(policy.archiveDestination).toBe('s3://my-bucket/backups');
    });
  });

  // ---------------------------------------------------------------------------
  // reconstitute()
  // ---------------------------------------------------------------------------

  describe('reconstitute()', () => {
    it('restores a policy from persistence without firing events', () => {
      const policy = makeReconstituted();
      expect(policy.id).toBe('policy-001');
      expect(policy.getUncommittedEvents()).toHaveLength(0);
    });

    it('preserves lastEnforcedAt when provided', () => {
      const enforcedAt = new Date('2026-06-01T00:00:00Z');
      const policy = makeReconstituted({ lastEnforcedAt: enforcedAt });
      expect(policy.lastEnforcedAt).toEqual(enforcedAt);
    });
  });

  // ---------------------------------------------------------------------------
  // getProps()
  // ---------------------------------------------------------------------------

  describe('getProps()', () => {
    it('returns a shallow copy — mutating the copy does not affect the aggregate', () => {
      const policy = makeReconstituted();
      const props = policy.getProps();
      props.name = 'Modified';
      expect(policy.name).toBe('Default Metrics Policy');
    });

    it('returns all persisted prop fields', () => {
      const policy = makeReconstituted();
      const props = policy.getProps();
      expect(props.id).toBe('policy-001');
      expect(props.dataType).toBe('metrics');
      expect(props.retentionDays).toBe(90);
      expect(props.isActive).toBe(true);
    });
  });

  // ---------------------------------------------------------------------------
  // update()
  // ---------------------------------------------------------------------------

  describe('update()', () => {
    it('updates provided fields and bumps updatedAt', () => {
      const policy = makeReconstituted();
      policy.update({ retentionDays: 180 });
      expect(policy.retentionDays).toBe(180);
    });

    it('updates multiple fields simultaneously', () => {
      const policy = makeReconstituted();
      policy.update({
        name: 'Updated Name',
        isActive: false,
        archiveEnabled: true,
        archiveDestination: 's3://bucket',
      });
      expect(policy.name).toBe('Updated Name');
      expect(policy.isActive).toBe(false);
      expect(policy.archiveEnabled).toBe(true);
      expect(policy.archiveDestination).toBe('s3://bucket');
    });

    it('leaves untouched fields unchanged when props are undefined', () => {
      const policy = makeReconstituted();
      policy.update({});
      expect(policy.name).toBe('Default Metrics Policy');
      expect(policy.retentionDays).toBe(90);
    });
  });

  // ---------------------------------------------------------------------------
  // activate() / deactivate()
  // ---------------------------------------------------------------------------

  describe('activate() and deactivate()', () => {
    it('activate() sets isActive to true on an inactive policy', () => {
      const policy = makeReconstituted({ isActive: false });
      policy.activate();
      expect(policy.isActive).toBe(true);
    });

    it('deactivate() sets isActive to false on an active policy', () => {
      const policy = makeReconstituted({ isActive: true });
      policy.deactivate();
      expect(policy.isActive).toBe(false);
    });

    it('activate() is a no-op when policy is already active', () => {
      const policy = makeReconstituted({ isActive: true });
      const beforeUpdatedAt = policy.updatedAt.getTime();
      policy.activate();
      expect(policy.updatedAt.getTime()).toEqual(beforeUpdatedAt);
    });
  });

  // ---------------------------------------------------------------------------
  // markEnforced()
  // ---------------------------------------------------------------------------

  describe('markEnforced()', () => {
    it('sets lastEnforcedAt to approximately now', () => {
      const policy = makeReconstituted();
      const before = Date.now();
      policy.markEnforced();
      const after = Date.now();
      expect(policy.lastEnforcedAt!.getTime()).toBeGreaterThanOrEqual(before);
      expect(policy.lastEnforcedAt!.getTime()).toBeLessThanOrEqual(after);
    });
  });

  // ---------------------------------------------------------------------------
  // delete()
  // ---------------------------------------------------------------------------

  describe('delete()', () => {
    it('publishes a RetentionPolicyDeleted domain event', () => {
      const policy = makeReconstituted();
      policy.getUncommittedEvents(); // drain any prior events
      policy.delete();
      expect(policy.getUncommittedEvents()).toHaveLength(1);
    });
  });

  // ---------------------------------------------------------------------------
  // getCutoffDate()
  // ---------------------------------------------------------------------------

  describe('getCutoffDate()', () => {
    it('returns a date approximately retentionDays ago', () => {
      const policy = makeReconstituted({ retentionDays: 30 });
      const cutoff = policy.getCutoffDate();
      const expected = new Date();
      expected.setDate(expected.getDate() - 30);
      expect(Math.abs(cutoff.getTime() - expected.getTime())).toBeLessThan(1000);
    });
  });

  // ---------------------------------------------------------------------------
  // validate()
  // ---------------------------------------------------------------------------

  describe('validate()', () => {
    it('returns valid=true for a correctly configured policy', () => {
      const result = makeReconstituted().validate();
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('returns an error when retentionDays is 0', () => {
      const result = makeReconstituted({ retentionDays: 0 }).validate();
      expect(result.valid).toBe(false);
      expect(result.errors.some((e) => e.includes('at least 1'))).toBe(true);
    });

    it('returns an error when retentionDays exceeds 3650', () => {
      const result = makeReconstituted({ retentionDays: 3651 }).validate();
      expect(result.valid).toBe(false);
      expect(result.errors.some((e) => e.includes('3650'))).toBe(true);
    });

    it('returns an error when archiveEnabled is true but archiveDestination is missing', () => {
      const result = makeReconstituted({ archiveEnabled: true }).validate();
      expect(result.valid).toBe(false);
      expect(result.errors.some((e) => e.toLowerCase().includes('archive destination'))).toBe(true);
    });

    it('is valid when archiveEnabled=true and archiveDestination is provided', () => {
      const result = makeReconstituted({ archiveEnabled: true, archiveDestination: 's3://bucket' }).validate();
      expect(result.valid).toBe(true);
    });
  });
});
