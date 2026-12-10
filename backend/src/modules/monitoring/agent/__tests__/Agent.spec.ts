import { Agent } from '../domain/aggregates/Agent';
import { AgentStatusEnum } from '../domain/value-objects/AgentStatus';
import { AgentTypeEnum } from '../domain/value-objects/AgentType';

describe('Agent', () => {
  const mockOrganizationId = '123e4567-e89b-12d3-a456-426614174000';
  const mockWorkspaceId = '123e4567-e89b-12d3-a456-426614174001';

  describe('create', () => {
    it('should create a new Agent with required fields', () => {
      const agent = Agent.create({
        name: 'tfo-agent-prod-001',
        type: AgentTypeEnum.TFO_AGENT,
        host: '10.0.1.100',
        organizationId: mockOrganizationId,
      });

      expect(agent).toBeDefined();
      expect(agent.getName()).toBe('tfo-agent-prod-001');
      expect(agent.getType().getValue()).toBe(AgentTypeEnum.TFO_AGENT);
      expect(agent.getHost()).toBe('10.0.1.100');
      expect(agent.getOrganizationId()).toBe(mockOrganizationId);
    });

    it('should initialize status as UNKNOWN on creation', () => {
      const agent = Agent.create({
        name: 'tfo-agent-002',
        type: AgentTypeEnum.TFO_COLLECTOR,
        host: '10.0.1.101',
        organizationId: mockOrganizationId,
      });

      expect(agent.getStatus().getValue()).toBe(AgentStatusEnum.UNKNOWN);
    });

    it('should generate a valid AgentId', () => {
      const agent = Agent.create({
        name: 'agent-uuid-test',
        type: AgentTypeEnum.PROMETHEUS,
        host: '10.0.2.50',
        organizationId: mockOrganizationId,
      });

      expect(agent.getId()).toBeDefined();
      expect(agent.getId().getValue()).toBeTruthy();
      expect(typeof agent.getId().getValue()).toBe('string');
    });

    it('should use provided id when specified', () => {
      const customId = '550e8400-e29b-41d4-a716-446655440000';
      const agent = Agent.create({
        id: customId,
        name: 'agent-with-id',
        type: AgentTypeEnum.TFO_AGENT,
        host: '10.0.3.10',
        organizationId: mockOrganizationId,
      });

      expect(agent.getId().getValue()).toBe(customId);
    });

    it('should emit AgentRegisteredEvent on creation', () => {
      const agent = Agent.create({
        name: 'event-test-agent',
        type: AgentTypeEnum.TFO_AGENT,
        host: '10.0.4.20',
        organizationId: mockOrganizationId,
        workspaceId: mockWorkspaceId,
      });

      expect(agent.domainEvents).toHaveLength(1);
      expect(agent.domainEvents[0].constructor.name).toBe('AgentRegisteredEvent');
    });

    it('should set labels and config when provided', () => {
      const labels = { env: 'production', region: 'us-east-1' };
      const config = { scrapeInterval: 30, targets: ['localhost:9090'] };

      const agent = Agent.create({
        name: 'configured-agent',
        type: AgentTypeEnum.PROMETHEUS,
        host: '10.0.5.100',
        organizationId: mockOrganizationId,
        labels,
        config,
      });

      expect(agent.getLabels()).toEqual(labels);
      expect(agent.getConfig()).toEqual(config);
    });

    it('should initialize with empty labels and config when not provided', () => {
      const agent = Agent.create({
        name: 'minimal-agent',
        type: AgentTypeEnum.TFO_AGENT,
        host: '10.0.6.10',
        organizationId: mockOrganizationId,
      });

      expect(agent.getLabels()).toEqual({});
      expect(agent.getConfig()).toEqual({});
    });

    it('should set port when provided', () => {
      const agent = Agent.create({
        name: 'agent-with-port',
        type: AgentTypeEnum.TFO_AGENT,
        host: '10.0.7.10',
        port: 4317,
        organizationId: mockOrganizationId,
      });

      expect(agent.getPort()).toBe(4317);
    });

    it('should set version when provided', () => {
      const agent = Agent.create({
        name: 'versioned-agent',
        type: AgentTypeEnum.TFO_AGENT,
        host: '10.0.8.10',
        version: '2.1.0',
        organizationId: mockOrganizationId,
      });

      expect(agent.getVersion()).toBe('2.1.0');
    });
  });

  describe('reconstitute', () => {
    it('should reconstitute an Agent from persistence data', () => {
      const now = new Date();
      const agent = Agent.reconstitute({
        id: '550e8400-e29b-41d4-a716-446655440001',
        name: 'reconstituted-agent',
        type: AgentTypeEnum.TFO_AGENT,
        host: '10.0.9.50',
        status: AgentStatusEnum.HEALTHY,
        labels: { region: 'eu-west-1' },
        config: {},
        organizationId: mockOrganizationId,
        createdAt: now,
        updatedAt: now,
      });

      expect(agent.getName()).toBe('reconstituted-agent');
      expect(agent.getStatus().getValue()).toBe(AgentStatusEnum.HEALTHY);
      expect(agent.getLabels()).toEqual({ region: 'eu-west-1' });
      expect(agent.domainEvents).toHaveLength(0);
    });

    it('should reconstitute with lastHeartbeat and deletedAt', () => {
      const now = new Date();
      const heartbeat = new Date(now.getTime() - 60000);
      const deletedAt = new Date(now.getTime() - 10000);

      const agent = Agent.reconstitute({
        id: '550e8400-e29b-41d4-a716-446655440002',
        name: 'deleted-agent',
        type: AgentTypeEnum.TFO_AGENT,
        host: '10.0.10.10',
        status: AgentStatusEnum.OFFLINE,
        labels: {},
        config: {},
        lastHeartbeat: heartbeat,
        organizationId: mockOrganizationId,
        createdAt: now,
        updatedAt: now,
        deletedAt,
      });

      expect(agent.getLastHeartbeat()).toEqual(heartbeat);
      expect(agent.getDeletedAt()).toEqual(deletedAt);
      expect(agent.isDeleted()).toBe(true);
    });
  });

  describe('update', () => {
    it('should update agent name', () => {
      const agent = Agent.create({
        name: 'old-name',
        type: AgentTypeEnum.TFO_AGENT,
        host: '10.0.11.10',
        organizationId: mockOrganizationId,
      });

      agent.update({ name: 'new-name' });

      expect(agent.getName()).toBe('new-name');
    });

    it('should update agent host and port', () => {
      const agent = Agent.create({
        name: 'agent-update-test',
        type: AgentTypeEnum.TFO_AGENT,
        host: '10.0.12.10',
        organizationId: mockOrganizationId,
      });

      agent.update({ host: '10.0.12.20', port: 9090 });

      expect(agent.getHost()).toBe('10.0.12.20');
      expect(agent.getPort()).toBe(9090);
    });

    it('should update updatedAt timestamp', () => {
      const agent = Agent.create({
        name: 'timestamp-test-agent',
        type: AgentTypeEnum.TFO_AGENT,
        host: '10.0.13.10',
        organizationId: mockOrganizationId,
      });

      const originalUpdatedAt = agent.getUpdatedAt();
      agent.update({ version: '2.2.0' });

      expect(agent.getUpdatedAt().getTime()).toBeGreaterThanOrEqual(originalUpdatedAt.getTime());
    });
  });

  describe('updateStatus', () => {
    it('should update status and emit AgentHealthUpdatedEvent on change', () => {
      const agent = Agent.create({
        name: 'status-test-agent',
        type: AgentTypeEnum.TFO_AGENT,
        host: '10.0.14.10',
        organizationId: mockOrganizationId,
      });

      agent.clearEvents(); // Clear registration event

      agent.updateStatus(AgentStatusEnum.HEALTHY);

      expect(agent.getStatus().getValue()).toBe(AgentStatusEnum.HEALTHY);
      expect(agent.domainEvents).toHaveLength(1);
      expect(agent.domainEvents[0].constructor.name).toBe('AgentHealthUpdatedEvent');
    });

    it('should NOT emit event if status unchanged', () => {
      const now = new Date();
      const agent = Agent.reconstitute({
        id: '550e8400-e29b-41d4-a716-446655440003',
        name: 'already-healthy',
        type: AgentTypeEnum.TFO_AGENT,
        host: '10.0.15.10',
        status: AgentStatusEnum.HEALTHY,
        labels: {},
        config: {},
        organizationId: mockOrganizationId,
        createdAt: now,
        updatedAt: now,
      });

      agent.updateStatus(AgentStatusEnum.HEALTHY);

      expect(agent.domainEvents).toHaveLength(0);
    });
  });

  describe('recordHeartbeat', () => {
    it('should update lastHeartbeat timestamp', () => {
      const agent = Agent.create({
        name: 'heartbeat-agent',
        type: AgentTypeEnum.TFO_AGENT,
        host: '10.0.16.10',
        organizationId: mockOrganizationId,
      });

      expect(agent.getLastHeartbeat()).toBeUndefined();
      agent.recordHeartbeat();
      expect(agent.getLastHeartbeat()).toBeDefined();
      expect(agent.getLastHeartbeat()!.getTime()).toBeLessThanOrEqual(Date.now());
    });

    it('should set status to HEALTHY when unhealthy and no explicit status given', () => {
      const now = new Date();
      const agent = Agent.reconstitute({
        id: '550e8400-e29b-41d4-a716-446655440004',
        name: 'unhealthy-agent',
        type: AgentTypeEnum.TFO_AGENT,
        host: '10.0.17.10',
        status: AgentStatusEnum.UNHEALTHY,
        labels: {},
        config: {},
        organizationId: mockOrganizationId,
        createdAt: now,
        updatedAt: now,
      });

      agent.recordHeartbeat();

      expect(agent.getStatus().getValue()).toBe(AgentStatusEnum.HEALTHY);
    });

    it('should set explicit status when provided', () => {
      const agent = Agent.create({
        name: 'explicit-status-agent',
        type: AgentTypeEnum.TFO_AGENT,
        host: '10.0.18.10',
        organizationId: mockOrganizationId,
      });

      agent.recordHeartbeat(AgentStatusEnum.DEGRADED);

      expect(agent.getStatus().getValue()).toBe(AgentStatusEnum.DEGRADED);
    });
  });

  describe('deregister', () => {
    it('should set deletedAt and emit AgentDeregisteredEvent', () => {
      const agent = Agent.create({
        name: 'to-deregister',
        type: AgentTypeEnum.TFO_AGENT,
        host: '10.0.19.10',
        organizationId: mockOrganizationId,
      });

      agent.clearEvents(); // Clear registration event

      expect(agent.isDeleted()).toBe(false);
      agent.deregister('Scheduled maintenance');

      expect(agent.isDeleted()).toBe(true);
      expect(agent.getDeletedAt()).toBeDefined();
      expect(agent.domainEvents).toHaveLength(1);
      expect(agent.domainEvents[0].constructor.name).toBe('AgentDeregisteredEvent');
    });
  });

  describe('isStale', () => {
    it('should return true when no heartbeat recorded', () => {
      const agent = Agent.create({
        name: 'new-agent',
        type: AgentTypeEnum.TFO_AGENT,
        host: '10.0.20.10',
        organizationId: mockOrganizationId,
      });

      expect(agent.isStale()).toBe(true);
    });

    it('should return false when heartbeat was recent', () => {
      const now = new Date();
      const agent = Agent.reconstitute({
        id: '550e8400-e29b-41d4-a716-446655440005',
        name: 'recent-heartbeat-agent',
        type: AgentTypeEnum.TFO_AGENT,
        host: '10.0.21.10',
        status: AgentStatusEnum.HEALTHY,
        labels: {},
        config: {},
        lastHeartbeat: now,
        organizationId: mockOrganizationId,
        createdAt: now,
        updatedAt: now,
      });

      expect(agent.isStale(5)).toBe(false);
    });

    it('should return true when heartbeat is older than threshold', () => {
      const oldHeartbeat = new Date(Date.now() - 10 * 60 * 1000); // 10 minutes ago
      const now = new Date();
      const agent = Agent.reconstitute({
        id: '550e8400-e29b-41d4-a716-446655440006',
        name: 'stale-agent',
        type: AgentTypeEnum.TFO_AGENT,
        host: '10.0.22.10',
        status: AgentStatusEnum.HEALTHY,
        labels: {},
        config: {},
        lastHeartbeat: oldHeartbeat,
        organizationId: mockOrganizationId,
        createdAt: now,
        updatedAt: now,
      });

      expect(agent.isStale(5)).toBe(true);
    });
  });
});
