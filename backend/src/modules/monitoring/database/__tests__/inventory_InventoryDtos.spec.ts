import 'reflect-metadata';
import {
  RegisterInstanceDto,
  UpdateInstanceDto,
  ListInstancesQueryDto,
  TestConnectionAdHocDto,
  AgentRegisterDto,
  AgentSyncDto,
  UpdateStatusDto,
  BulkOperationDto,
  ManageTagsDto,
  CreateMonitoringRuleDto,
  UpdateMonitoringRuleDto,
} from '../db-inventory/presentation/dto/request.dto';
import {
  TagDto,
  MonitoringRuleResponseDto,
  InstanceResponseDto,
  InstanceDetailDto,
  FleetStatsDto,
  FleetStatsByTypeDto,
  FleetStatsByProviderDto,
  FleetStatsByStatusDto,
  TestConnectionResultDto,
  BulkOperationResultDto,
  DatabaseTypeMetadataDto,
  ProviderDto,
  PaginatedResponseDto,
} from '../db-inventory/presentation/dto/response.dto';

describe('Inventory Request DTOs', () => {
  describe('RegisterInstanceDto', () => {
    it('should set and get all properties', () => {
      const dto = new RegisterInstanceDto();
      dto.type = 'postgresql';
      dto.name = 'my-db';
      dto.host = 'db.example.com';
      dto.port = 5432;
      dto.database_name = 'mydb';
      dto.provider = 'self-hosted';
      dto.environment = 'production';
      dto.region = 'us-east-1';
      dto.display_name = 'My DB';
      dto.connection_config = { ssl: true };
      dto.collection_config = { interval: 15 };
      dto.tags = [{ key: 'env', value: 'prod' }];

      expect(dto.type).toBe('postgresql');
      expect(dto.name).toBe('my-db');
      expect(dto.host).toBe('db.example.com');
      expect(dto.port).toBe(5432);
      expect(dto.database_name).toBe('mydb');
      expect(dto.provider).toBe('self-hosted');
      expect(dto.environment).toBe('production');
      expect(dto.region).toBe('us-east-1');
      expect(dto.display_name).toBe('My DB');
      expect(dto.connection_config).toEqual({ ssl: true });
      expect(dto.collection_config).toEqual({ interval: 15 });
      expect(dto.tags).toEqual([{ key: 'env', value: 'prod' }]);
    });
  });

  describe('UpdateInstanceDto', () => {
    it('should set and get optional properties', () => {
      const dto = new UpdateInstanceDto();
      dto.name = 'updated-db';
      dto.host = 'new-host.example.com';
      dto.port = 3306;
      dto.database_name = 'newdb';
      dto.provider = 'aws-rds';
      dto.environment = 'staging';
      dto.region = 'eu-west-1';
      dto.display_name = 'Updated DB';
      dto.connection_config = { ssl: false };
      dto.collection_config = { interval: 30 };
      dto.type = 'mysql';

      expect(dto.name).toBe('updated-db');
      expect(dto.host).toBe('new-host.example.com');
      expect(dto.port).toBe(3306);
      expect(dto.type).toBe('mysql');
    });

    it('should allow all properties to be undefined', () => {
      const dto = new UpdateInstanceDto();
      expect(dto.name).toBeUndefined();
      expect(dto.host).toBeUndefined();
      expect(dto.port).toBeUndefined();
    });
  });

  describe('ListInstancesQueryDto', () => {
    it('should have default values', () => {
      const dto = new ListInstancesQueryDto();
      expect(dto.page).toBe(1);
      expect(dto.page_size).toBe(20);
    });

    it('should set and get filter properties', () => {
      const dto = new ListInstancesQueryDto();
      dto.page = 2;
      dto.page_size = 50;
      dto.sort_by = 'name';
      dto.sort_dir = 'ASC';
      dto.type = 'postgresql';
      dto.provider = 'aws-rds';
      dto.status = 'online';
      dto.environment = 'production';
      dto.search = 'my-db';

      expect(dto.page).toBe(2);
      expect(dto.page_size).toBe(50);
      expect(dto.sort_by).toBe('name');
      expect(dto.sort_dir).toBe('ASC');
      expect(dto.type).toBe('postgresql');
      expect(dto.provider).toBe('aws-rds');
      expect(dto.status).toBe('online');
      expect(dto.environment).toBe('production');
      expect(dto.search).toBe('my-db');
    });
  });

  describe('TestConnectionAdHocDto', () => {
    it('should set and get properties', () => {
      const dto = new TestConnectionAdHocDto();
      dto.type = 'mysql';
      dto.connection_config = { host: 'db.example.com', port: 3306 };
      expect(dto.type).toBe('mysql');
      expect(dto.connection_config).toEqual({ host: 'db.example.com', port: 3306 });
    });
  });

  describe('AgentRegisterDto', () => {
    it('should set and get all properties', () => {
      const dto = new AgentRegisterDto();
      dto.type = 'postgresql';
      dto.host = 'db.example.com';
      dto.port = 5432;
      dto.database_name = 'mydb';
      dto.version = '15.4';
      dto.provider = 'self-hosted';
      dto.metadata = { os: 'linux' };
      dto.agent_id = 'agent-001';
      dto.tags = [{ key: 'env', value: 'prod' }];

      expect(dto.type).toBe('postgresql');
      expect(dto.host).toBe('db.example.com');
      expect(dto.port).toBe(5432);
      expect(dto.database_name).toBe('mydb');
      expect(dto.version).toBe('15.4');
      expect(dto.provider).toBe('self-hosted');
      expect(dto.metadata).toEqual({ os: 'linux' });
      expect(dto.agent_id).toBe('agent-001');
      expect(dto.tags).toEqual([{ key: 'env', value: 'prod' }]);
    });
  });

  describe('AgentSyncDto', () => {
    it('should set and get properties', () => {
      const dto = new AgentSyncDto();
      dto.version = '16.0';
      dto.metadata = { uptime: 86400 };
      dto.status = 'online';
      dto.error_message = null as any;

      expect(dto.version).toBe('16.0');
      expect(dto.metadata).toEqual({ uptime: 86400 });
      expect(dto.status).toBe('online');
    });

    it('should allow all optional properties', () => {
      const dto = new AgentSyncDto();
      expect(dto.version).toBeUndefined();
      expect(dto.metadata).toBeUndefined();
      expect(dto.status).toBeUndefined();
      expect(dto.error_message).toBeUndefined();
    });
  });

  describe('UpdateStatusDto', () => {
    it('should set and get properties', () => {
      const dto = new UpdateStatusDto();
      dto.status = 'maintenance';
      dto.maintenance_until = '2024-12-31T00:00:00Z';
      expect(dto.status).toBe('maintenance');
      expect(dto.maintenance_until).toBe('2024-12-31T00:00:00Z');
    });
  });

  describe('BulkOperationDto', () => {
    it('should set and get properties', () => {
      const dto = new BulkOperationDto();
      dto.operation = 'restart';
      dto.instance_ids = ['id-1', 'id-2'];
      dto.payload = { force: true };

      expect(dto.operation).toBe('restart');
      expect(dto.instance_ids).toEqual(['id-1', 'id-2']);
      expect(dto.payload).toEqual({ force: true });
    });
  });

  describe('ManageTagsDto', () => {
    it('should set and get properties', () => {
      const dto = new ManageTagsDto();
      dto.tags = [{ key: 'team', value: 'backend' }, { key: 'env', value: 'staging' }];
      expect(dto.tags).toHaveLength(2);
      expect(dto.tags[0].key).toBe('team');
    });
  });

  describe('CreateMonitoringRuleDto', () => {
    it('should set and get all properties', () => {
      const dto = new CreateMonitoringRuleDto();
      dto.metric_name = 'cpu_usage';
      dto.operator = 'gt';
      dto.threshold = 90;
      dto.duration_seconds = 300;
      dto.severity = 'critical';
      dto.notification_channel_ids = ['ch-1'];
      dto.cooldown_seconds = 600;
      dto.description = 'High CPU alert';

      expect(dto.metric_name).toBe('cpu_usage');
      expect(dto.operator).toBe('gt');
      expect(dto.threshold).toBe(90);
      expect(dto.duration_seconds).toBe(300);
      expect(dto.severity).toBe('critical');
      expect(dto.notification_channel_ids).toEqual(['ch-1']);
      expect(dto.cooldown_seconds).toBe(600);
      expect(dto.description).toBe('High CPU alert');
    });
  });

  describe('UpdateMonitoringRuleDto', () => {
    it('should set and get optional properties', () => {
      const dto = new UpdateMonitoringRuleDto();
      dto.metric_name = 'memory_usage';
      dto.operator = 'lt';
      dto.threshold = 10;
      dto.duration_seconds = 60;
      dto.severity = 'warning';
      dto.enabled = false;
      dto.notification_channel_ids = ['ch-2'];
      dto.cooldown_seconds = 120;
      dto.description = 'Low memory';

      expect(dto.metric_name).toBe('memory_usage');
      expect(dto.operator).toBe('lt');
      expect(dto.threshold).toBe(10);
      expect(dto.enabled).toBe(false);
    });

    it('should allow all properties to be undefined', () => {
      const dto = new UpdateMonitoringRuleDto();
      expect(dto.metric_name).toBeUndefined();
      expect(dto.threshold).toBeUndefined();
      expect(dto.enabled).toBeUndefined();
    });
  });
});

describe('Inventory Response DTOs', () => {
  describe('TagDto', () => {
    it('should set and get properties', () => {
      const dto = new TagDto();
      dto.id = 'tag-1';
      dto.instanceId = 'inst-1';
      dto.key = 'env';
      dto.value = 'prod';
      expect(dto.id).toBe('tag-1');
      expect(dto.instanceId).toBe('inst-1');
      expect(dto.key).toBe('env');
      expect(dto.value).toBe('prod');
    });
  });

  describe('MonitoringRuleResponseDto', () => {
    it('should set and get all properties', () => {
      const dto = new MonitoringRuleResponseDto();
      dto.id = 'rule-1';
      dto.instanceId = 'inst-1';
      dto.instanceName = 'my-db';
      dto.metricName = 'cpu_usage';
      dto.operator = 'gt';
      dto.threshold = 90;
      dto.durationSeconds = 300;
      dto.severity = 'critical';
      dto.enabled = true;
      dto.notificationChannelIds = ['ch-1'];
      dto.cooldownSeconds = 600;
      dto.description = 'High CPU';
      dto.lastTriggeredAt = new Date();
      dto.createdAt = new Date();
      dto.updatedAt = new Date();

      expect(dto.id).toBe('rule-1');
      expect(dto.instanceId).toBe('inst-1');
      expect(dto.instanceName).toBe('my-db');
      expect(dto.metricName).toBe('cpu_usage');
      expect(dto.operator).toBe('gt');
      expect(dto.threshold).toBe(90);
      expect(dto.durationSeconds).toBe(300);
      expect(dto.severity).toBe('critical');
      expect(dto.enabled).toBe(true);
      expect(dto.notificationChannelIds).toEqual(['ch-1']);
      expect(dto.cooldownSeconds).toBe(600);
      expect(dto.description).toBe('High CPU');
      expect(dto.lastTriggeredAt).toBeInstanceOf(Date);
    });
  });

  describe('InstanceResponseDto', () => {
    it('should set and get all properties', () => {
      const dto = new InstanceResponseDto();
      dto.id = 'inst-1';
      dto.name = 'my-db';
      dto.displayName = 'My DB';
      dto.type = 'postgresql';
      dto.host = 'db.example.com';
      dto.port = 5432;
      dto.databaseName = 'mydb';
      dto.version = '15.4';
      dto.provider = 'self-hosted';
      dto.region = 'us-east-1';
      dto.environment = 'production';
      dto.status = 'online';
      dto.connectionConfig = { ssl: true };
      dto.collectionConfig = { interval: 15 };
      dto.metadata = { uptime: 86400 };
      dto.lastSeenAt = new Date();
      dto.lastError = null as any;
      dto.errorCount = 0;
      dto.maintenanceUntil = undefined;
      dto.agentId = 'agent-1';
      dto.organizationId = 'a0000000-0000-0000-0000-000000000001';
      dto.workspaceId = 'ws-1';
      dto.tenantId = 'ten-1';
      dto.createdAt = new Date();
      dto.updatedAt = new Date();

      expect(dto.id).toBe('inst-1');
      expect(dto.name).toBe('my-db');
      expect(dto.type).toBe('postgresql');
      expect(dto.host).toBe('db.example.com');
      expect(dto.port).toBe(5432);
      expect(dto.status).toBe('online');
      expect(dto.organizationId).toBe('a0000000-0000-0000-0000-000000000001');
    });
  });

  describe('InstanceDetailDto', () => {
    it('should extend InstanceResponseDto with tags and rules', () => {
      const dto = new InstanceDetailDto();
      dto.id = 'inst-1';
      dto.name = 'my-db';
      dto.type = 'postgresql';
      dto.host = 'db.example.com';
      dto.port = 5432;
      dto.provider = 'self-hosted';
      dto.status = 'online';
      dto.connectionConfig = {};
      dto.collectionConfig = {};
      dto.metadata = {};
      dto.errorCount = 0;
      dto.organizationId = 'a0000000-0000-0000-0000-000000000001';
      dto.createdAt = new Date();
      dto.updatedAt = new Date();
      dto.tags = [{ id: 'tag-1', instanceId: 'inst-1', key: 'env', value: 'prod' }];
      dto.rules = [{ id: 'rule-1', instanceId: 'inst-1', instanceName: 'my-db', metricName: 'cpu', operator: 'gt', threshold: 90, durationSeconds: 300, severity: 'warning', enabled: true, notificationChannelIds: [], cooldownSeconds: 60 }];

      expect(dto.tags).toHaveLength(1);
      expect(dto.rules).toHaveLength(1);
      expect(dto.tags[0].key).toBe('env');
    });
  });

  describe('FleetStatsDto', () => {
    it('should set and get all properties', () => {
      const dto = new FleetStatsDto();
      dto.total = 10;
      dto.online = 8;
      dto.offline = 1;
      dto.degraded = 1;
      dto.maintenance = 0;
      dto.unknown = 0;
      dto.typeCount = 3;
      dto.providerCount = 2;
      dto.activeRules = 15;

      expect(dto.total).toBe(10);
      expect(dto.online).toBe(8);
      expect(dto.offline).toBe(1);
      expect(dto.degraded).toBe(1);
      expect(dto.maintenance).toBe(0);
      expect(dto.unknown).toBe(0);
      expect(dto.typeCount).toBe(3);
      expect(dto.providerCount).toBe(2);
      expect(dto.activeRules).toBe(15);
    });
  });

  describe('FleetStatsByTypeDto', () => {
    it('should set and get all properties', () => {
      const dto = new FleetStatsByTypeDto();
      dto.type = 'postgresql';
      dto.total = 5;
      dto.online = 4;
      dto.offline = 1;
      dto.degraded = 0;
      dto.maintenance = 0;
      expect(dto.type).toBe('postgresql');
      expect(dto.total).toBe(5);
    });
  });

  describe('FleetStatsByProviderDto', () => {
    it('should set and get all properties', () => {
      const dto = new FleetStatsByProviderDto();
      dto.provider = 'aws-rds';
      dto.total = 3;
      dto.online = 3;
      dto.offline = 0;
      dto.degraded = 0;
      dto.maintenance = 0;
      expect(dto.provider).toBe('aws-rds');
    });
  });

  describe('FleetStatsByStatusDto', () => {
    it('should set and get all properties', () => {
      const dto = new FleetStatsByStatusDto();
      dto.status = 'online';
      dto.total = 8;
      dto.types = { postgresql: 5, mysql: 3 };
      expect(dto.status).toBe('online');
      expect(dto.total).toBe(8);
      expect(dto.types.postgresql).toBe(5);
    });
  });

  describe('TestConnectionResultDto', () => {
    it('should set and get all properties for success', () => {
      const dto = new TestConnectionResultDto();
      dto.success = true;
      dto.latencyMs = 12;
      dto.version = '15.4';
      dto.serverInfo = { platform: 'linux' };
      expect(dto.success).toBe(true);
      expect(dto.latencyMs).toBe(12);
      expect(dto.version).toBe('15.4');
      expect(dto.serverInfo).toEqual({ platform: 'linux' });
    });

    it('should set error properties', () => {
      const dto = new TestConnectionResultDto();
      dto.success = false;
      dto.latencyMs = 5000;
      dto.error = 'Connection refused';
      expect(dto.success).toBe(false);
      expect(dto.error).toBe('Connection refused');
    });
  });

  describe('BulkOperationResultDto', () => {
    it('should set and get all properties', () => {
      const dto = new BulkOperationResultDto();
      dto.operation = 'restart';
      dto.total = 3;
      dto.succeeded = 2;
      dto.failed = 1;
      dto.errors = [{ instanceId: 'inst-1', error: 'Timeout' }];
      expect(dto.operation).toBe('restart');
      expect(dto.total).toBe(3);
      expect(dto.succeeded).toBe(2);
      expect(dto.failed).toBe(1);
      expect(dto.errors[0].instanceId).toBe('inst-1');
    });
  });

  describe('DatabaseTypeMetadataDto', () => {
    it('should set and get all properties', () => {
      const dto = new DatabaseTypeMetadataDto();
      dto.type = 'postgresql';
      dto.label = 'PostgreSQL';
      dto.category = 'relational';
      dto.providers = ['self-hosted', 'aws-rds'];
      dto.defaultPort = 5432;
      dto.agentRequired = true;
      dto.metricPrefix = 'db.postgresql';
      dto.connectionSchema = { host: 'string' };
      dto.collectionSchema = { interval: 'number' };

      expect(dto.type).toBe('postgresql');
      expect(dto.label).toBe('PostgreSQL');
      expect(dto.category).toBe('relational');
      expect(dto.providers).toHaveLength(2);
      expect(dto.defaultPort).toBe(5432);
      expect(dto.agentRequired).toBe(true);
    });
  });

  describe('ProviderDto', () => {
    it('should set and get all properties', () => {
      const dto = new ProviderDto();
      dto.value = 'aws-rds';
      dto.label = 'AWS RDS';
      dto.cloudProvider = 'aws';
      expect(dto.value).toBe('aws-rds');
      expect(dto.label).toBe('AWS RDS');
      expect(dto.cloudProvider).toBe('aws');
    });

    it('should allow optional cloudProvider', () => {
      const dto = new ProviderDto();
      dto.value = 'self-hosted';
      dto.label = 'Self Hosted';
      expect(dto.cloudProvider).toBeUndefined();
    });
  });

  describe('PaginatedResponseDto', () => {
    it('should set and get all properties', () => {
      const dto = new PaginatedResponseDto<string>();
      dto.data = ['a', 'b', 'c'];
      dto.total = 100;
      dto.page = 1;
      dto.pageSize = 20;
      dto.totalPages = 5;
      expect(dto.data).toHaveLength(3);
      expect(dto.total).toBe(100);
      expect(dto.page).toBe(1);
      expect(dto.pageSize).toBe(20);
      expect(dto.totalPages).toBe(5);
    });
  });
});
