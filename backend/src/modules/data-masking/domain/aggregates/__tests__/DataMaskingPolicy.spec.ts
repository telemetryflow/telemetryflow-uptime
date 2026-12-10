import { DataMaskingPolicy, DataMaskingPolicyProps } from '../DataMaskingPolicy';
import { MaskType, MatchType, TargetField } from '../../value-objects/MaskingRule';

function makeProps(overrides: Partial<DataMaskingPolicyProps> = {}): DataMaskingPolicyProps {
  return {
    id: 'policy-1',
    organizationId: 'org-1',
    name: 'Default PII Policy',
    enabled: true,
    rules: [],
    createdBy: 'user-1',
    createdAt: new Date('2024-01-01T00:00:00Z'),
    updatedAt: new Date('2024-01-02T00:00:00Z'),
    ...overrides,
  };
}

describe('DataMaskingPolicy', () => {
  describe('construction', () => {
    it('creates a policy with required fields', () => {
      // Arrange
      const props = makeProps();

      // Act
      const policy = new DataMaskingPolicy(props);

      // Assert
      expect(policy.id).toBe('policy-1');
      expect(policy.organizationId).toBe('org-1');
      expect(policy.name).toBe('Default PII Policy');
      expect(policy.enabled).toBe(true);
      expect(policy.rules).toEqual([]);
    });

    it('sets optional fields when provided', () => {
      // Arrange
      const props = makeProps({
        workspaceId: 'ws-1',
        description: 'Masks PII from logs',
        updatedBy: 'user-2',
      });

      // Act
      const policy = new DataMaskingPolicy(props);

      // Assert
      expect(policy.workspaceId).toBe('ws-1');
      expect(policy.description).toBe('Masks PII from logs');
      expect(policy.updatedBy).toBe('user-2');
    });

    it('leaves optional fields undefined when not provided', () => {
      // Arrange
      const props = makeProps();

      // Act
      const policy = new DataMaskingPolicy(props);

      // Assert
      expect(policy.workspaceId).toBeUndefined();
      expect(policy.description).toBeUndefined();
      expect(policy.updatedBy).toBeUndefined();
    });

    it('handles null/undefined rules array gracefully', () => {
      // Arrange
      const props = makeProps({ rules: undefined as any });

      // Act
      const policy = new DataMaskingPolicy(props);

      // Assert
      expect(policy.rules).toEqual([]);
    });

    it('sorts rules by priority ascending', () => {
      // Arrange
      const props = makeProps({
        rules: [
          {
            id: 'r3', name: 'Rule 3', enabled: true, priority: 30,
            targetField: TargetField.BODY, matchType: MatchType.BUILTIN,
            maskType: MaskType.REDACT,
          },
          {
            id: 'r1', name: 'Rule 1', enabled: true, priority: 10,
            targetField: TargetField.BODY, matchType: MatchType.BUILTIN,
            maskType: MaskType.REDACT,
          },
          {
            id: 'r2', name: 'Rule 2', enabled: true, priority: 20,
            targetField: TargetField.BODY, matchType: MatchType.BUILTIN,
            maskType: MaskType.REDACT,
          },
        ],
      });

      // Act
      const policy = new DataMaskingPolicy(props);

      // Assert
      expect(policy.rules[0].priority).toBe(10);
      expect(policy.rules[1].priority).toBe(20);
      expect(policy.rules[2].priority).toBe(30);
    });
  });

  describe('activeRules', () => {
    it('returns only enabled rules', () => {
      // Arrange
      const props = makeProps({
        rules: [
          {
            id: 'r1', name: 'Enabled Rule', enabled: true, priority: 1,
            targetField: TargetField.BODY, matchType: MatchType.BUILTIN,
            maskType: MaskType.REDACT,
          },
          {
            id: 'r2', name: 'Disabled Rule', enabled: false, priority: 2,
            targetField: TargetField.BODY, matchType: MatchType.BUILTIN,
            maskType: MaskType.REDACT,
          },
        ],
      });
      const policy = new DataMaskingPolicy(props);

      // Act
      const active = policy.activeRules;

      // Assert
      expect(active).toHaveLength(1);
      expect(active[0].name).toBe('Enabled Rule');
    });

    it('returns empty array when no rules exist', () => {
      // Arrange
      const policy = new DataMaskingPolicy(makeProps());

      // Act & Assert
      expect(policy.activeRules).toEqual([]);
    });

    it('returns all rules when all are enabled', () => {
      // Arrange
      const props = makeProps({
        rules: [
          {
            id: 'r1', name: 'Rule 1', enabled: true, priority: 1,
            targetField: TargetField.BODY, matchType: MatchType.BUILTIN,
            maskType: MaskType.REDACT,
          },
          {
            id: 'r2', name: 'Rule 2', enabled: true, priority: 2,
            targetField: TargetField.BODY, matchType: MatchType.BUILTIN,
            maskType: MaskType.REDACT,
          },
        ],
      });
      const policy = new DataMaskingPolicy(props);

      // Act & Assert
      expect(policy.activeRules).toHaveLength(2);
    });
  });

  describe('hasActiveRules', () => {
    it('returns false when there are no rules', () => {
      // Arrange
      const policy = new DataMaskingPolicy(makeProps());

      // Act & Assert
      expect(policy.hasActiveRules).toBe(false);
    });

    it('returns false when all rules are disabled', () => {
      // Arrange
      const props = makeProps({
        rules: [
          {
            id: 'r1', name: 'Disabled Rule', enabled: false, priority: 1,
            targetField: TargetField.BODY, matchType: MatchType.BUILTIN,
            maskType: MaskType.REDACT,
          },
        ],
      });
      const policy = new DataMaskingPolicy(props);

      // Act & Assert
      expect(policy.hasActiveRules).toBe(false);
    });

    it('returns true when at least one rule is enabled', () => {
      // Arrange
      const props = makeProps({
        rules: [
          {
            id: 'r1', name: 'Disabled', enabled: false, priority: 1,
            targetField: TargetField.BODY, matchType: MatchType.BUILTIN,
            maskType: MaskType.REDACT,
          },
          {
            id: 'r2', name: 'Enabled', enabled: true, priority: 2,
            targetField: TargetField.BODY, matchType: MatchType.BUILTIN,
            maskType: MaskType.REDACT,
          },
        ],
      });
      const policy = new DataMaskingPolicy(props);

      // Act & Assert
      expect(policy.hasActiveRules).toBe(true);
    });
  });

  describe('disabled policy', () => {
    it('can be created with enabled=false', () => {
      // Arrange
      const props = makeProps({ enabled: false });

      // Act
      const policy = new DataMaskingPolicy(props);

      // Assert
      expect(policy.enabled).toBe(false);
    });
  });
});
