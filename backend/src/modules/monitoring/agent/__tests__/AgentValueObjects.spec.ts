import { AgentId } from '../domain/value-objects/AgentId';
import { AgentStatus, AgentStatusEnum } from '../domain/value-objects/AgentStatus';
import { AgentType, AgentTypeEnum } from '../domain/value-objects/AgentType';

// ─── AgentId ────────────────────────────────────────────────────────────────

describe('AgentId', () => {
  describe('generate', () => {
    it('should generate a unique UUID', () => {
      const id1 = AgentId.generate();
      const id2 = AgentId.generate();

      expect(id1.getValue()).toBeTruthy();
      expect(id2.getValue()).toBeTruthy();
      expect(id1.getValue()).not.toBe(id2.getValue());
    });

    it('should generate string values', () => {
      const id = AgentId.generate();
      expect(typeof id.getValue()).toBe('string');
    });
  });

  describe('fromString', () => {
    it('should create AgentId from valid string', () => {
      const value = '550e8400-e29b-41d4-a716-446655440000';
      const id = AgentId.fromString(value);
      expect(id.getValue()).toBe(value);
    });

    it('should throw for empty string', () => {
      expect(() => AgentId.fromString('')).toThrow();
    });

    it('should throw for non-string values', () => {
      expect(() => AgentId.fromString(null as any)).toThrow();
      expect(() => AgentId.fromString(undefined as any)).toThrow();
    });
  });

  describe('toString', () => {
    it('should return string representation', () => {
      const value = '550e8400-e29b-41d4-a716-446655440001';
      const id = AgentId.fromString(value);
      expect(id.toString()).toBe(value);
    });
  });

  describe('equals', () => {
    it('should return true for same value', () => {
      const value = '550e8400-e29b-41d4-a716-446655440002';
      const id1 = AgentId.fromString(value);
      const id2 = AgentId.fromString(value);
      expect(id1.equals(id2)).toBe(true);
    });

    it('should return false for different values', () => {
      const id1 = AgentId.fromString('550e8400-e29b-41d4-a716-446655440003');
      const id2 = AgentId.fromString('550e8400-e29b-41d4-a716-446655440004');
      expect(id1.equals(id2)).toBe(false);
    });
  });
});

// ─── AgentStatus ─────────────────────────────────────────────────────────────

describe('AgentStatus', () => {
  describe('factory methods', () => {
    it('should create HEALTHY status', () => {
      const status = AgentStatus.healthy();
      expect(status.getValue()).toBe(AgentStatusEnum.HEALTHY);
      expect(status.isHealthy()).toBe(true);
    });

    it('should create UNHEALTHY status', () => {
      const status = AgentStatus.unhealthy();
      expect(status.getValue()).toBe(AgentStatusEnum.UNHEALTHY);
      expect(status.isHealthy()).toBe(false);
    });

    it('should create UNKNOWN status', () => {
      const status = AgentStatus.unknown();
      expect(status.getValue()).toBe(AgentStatusEnum.UNKNOWN);
      expect(status.isHealthy()).toBe(false);
    });

    it('should create OFFLINE status', () => {
      const status = AgentStatus.offline();
      expect(status.getValue()).toBe(AgentStatusEnum.OFFLINE);
      expect(status.isHealthy()).toBe(false);
    });

    it('should create DEGRADED status', () => {
      const status = AgentStatus.degraded();
      expect(status.getValue()).toBe(AgentStatusEnum.DEGRADED);
      expect(status.isWarning()).toBe(true);
    });

    it('should create WARNING status', () => {
      const status = AgentStatus.warning();
      expect(status.getValue()).toBe(AgentStatusEnum.WARNING);
      expect(status.isWarning()).toBe(true);
    });
  });

  describe('create from string', () => {
    it('should create status from valid string', () => {
      const status = AgentStatus.create('healthy');
      expect(status.getValue()).toBe(AgentStatusEnum.HEALTHY);
    });

    it('should return UNKNOWN for invalid string', () => {
      const status = AgentStatus.create('invalid-status');
      expect(status.getValue()).toBe(AgentStatusEnum.UNKNOWN);
    });
  });

  describe('fromEnum', () => {
    it('should create from enum value', () => {
      const status = AgentStatus.fromEnum(AgentStatusEnum.DEGRADED);
      expect(status.getValue()).toBe(AgentStatusEnum.DEGRADED);
    });
  });

  describe('isAvailable', () => {
    it('should return true for HEALTHY, DEGRADED, WARNING', () => {
      expect(AgentStatus.healthy().isAvailable()).toBe(true);
      expect(AgentStatus.degraded().isAvailable()).toBe(true);
      expect(AgentStatus.warning().isAvailable()).toBe(true);
    });

    it('should return false for UNHEALTHY, OFFLINE, UNKNOWN', () => {
      expect(AgentStatus.unhealthy().isAvailable()).toBe(false);
      expect(AgentStatus.offline().isAvailable()).toBe(false);
      expect(AgentStatus.unknown().isAvailable()).toBe(false);
    });
  });

  describe('toString', () => {
    it('should return string representation', () => {
      expect(AgentStatus.healthy().toString()).toBe('healthy');
      expect(AgentStatus.unhealthy().toString()).toBe('unhealthy');
      expect(AgentStatus.unknown().toString()).toBe('unknown');
    });
  });
});

// ─── AgentType ───────────────────────────────────────────────────────────────

describe('AgentType', () => {
  describe('create', () => {
    it('should create from valid type string', () => {
      const type = AgentType.create(AgentTypeEnum.TFO_AGENT);
      expect(type.getValue()).toBe(AgentTypeEnum.TFO_AGENT);
    });

    it('should throw for invalid type', () => {
      expect(() => AgentType.create('invalid-type')).toThrow();
    });

    it('should create all valid types', () => {
      const validTypes = Object.values(AgentTypeEnum);
      for (const t of validTypes) {
        const agentType = AgentType.create(t);
        expect(agentType.getValue()).toBe(t);
      }
    });
  });

  describe('fromEnum', () => {
    it('should create from enum value', () => {
      const type = AgentType.fromEnum(AgentTypeEnum.PROMETHEUS);
      expect(type.getValue()).toBe(AgentTypeEnum.PROMETHEUS);
    });
  });

  describe('type predicates', () => {
    it('should identify OTEL_COLLECTOR type', () => {
      const type = AgentType.create(AgentTypeEnum.OTEL_COLLECTOR);
      expect(type.isOtelCollector()).toBe(true);
      expect(type.isPrometheus()).toBe(false);
    });

    it('should identify PROMETHEUS type', () => {
      const type = AgentType.create(AgentTypeEnum.PROMETHEUS);
      expect(type.isPrometheus()).toBe(true);
      expect(type.isOtelCollector()).toBe(false);
    });
  });

  describe('toString', () => {
    it('should return string representation', () => {
      expect(AgentType.create(AgentTypeEnum.TFO_AGENT).toString()).toBe('tfo-agent');
      expect(AgentType.create(AgentTypeEnum.PROMETHEUS).toString()).toBe('prometheus');
    });
  });
});
