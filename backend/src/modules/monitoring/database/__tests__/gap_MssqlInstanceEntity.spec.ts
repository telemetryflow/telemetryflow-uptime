import {
  MssqlInstanceEntity,
  AuthType,
  InstanceStatus,
  EngineEdition,
} from '../db-mssql/domain/entities/mssql-instance.entity';

describe('MssqlInstanceEntity Enums', () => {
  it('AuthType has all auth mechanisms', () => {
    expect(AuthType.SQL_SERVER).toBe('sql_server');
    expect(AuthType.WINDOWS_NTLM).toBe('windows_ntlm');
    expect(AuthType.WINDOWS_KERBEROS).toBe('windows_kerberos');
  });

  it('InstanceStatus has all operational states', () => {
    expect(InstanceStatus.ONLINE).toBe('online');
    expect(InstanceStatus.OFFLINE).toBe('offline');
    expect(InstanceStatus.DEGRADED).toBe('degraded');
    expect(InstanceStatus.UNKNOWN).toBe('unknown');
  });

  it('EngineEdition has numeric codes for every supported edition', () => {
    expect(EngineEdition.PERSONAL).toBe(1);
    expect(EngineEdition.STANDARD).toBe(2);
    expect(EngineEdition.ENTERPRISE).toBe(3);
    expect(EngineEdition.EXPRESS).toBe(4);
    expect(EngineEdition.AZURE_SQL_DB).toBe(5);
    expect(EngineEdition.AZURE_MI).toBe(6);
    expect(EngineEdition.AZURE_EDGE).toBe(7);
    expect(EngineEdition.STANDALONE).toBe(8);
  });
});

describe('MssqlInstanceEntity Construction', () => {
  it('instantiates with sensible defaults on required fields', () => {
    const entity = new MssqlInstanceEntity();
    expect(entity).toBeInstanceOf(MssqlInstanceEntity);
    expect(entity.id).toBeUndefined();
    expect(entity.port).toBeUndefined();
  });

  it('accepts full field assignment for a self-hosted enterprise instance', () => {
    const entity = new MssqlInstanceEntity();
    entity.id = 'inst-1';
    entity.name = 'primary-sql';
    entity.host = 'sql.internal';
    entity.port = 1433;
    entity.authType = AuthType.SQL_SERVER;
    entity.username = 'sa';
    entity.databaseName = 'telemetryflow';
    entity.encrypt = true;
    entity.trustServerCertificate = false;
    entity.engineEdition = EngineEdition.ENTERPRISE;
    entity.status = InstanceStatus.ONLINE;
    entity.tags = { env: 'prod' };
    entity.collectionIntervalSeconds = 15;
    entity.queryAnalyticsEnabled = true;
    entity.indexMonitoringEnabled = true;
    entity.agMonitoringEnabled = true;
    entity.includeDatabases = ['telemetryflow'];
    entity.excludeDatabases = ['tempdb'];
    entity.organizationId = 'org-1';
    entity.workspaceId = 'ws-1';
    entity.tenantId = 'tenant-1';

    expect(entity.id).toBe('inst-1');
    expect(entity.host).toBe('sql.internal');
    expect(entity.authType).toBe(AuthType.SQL_SERVER);
    expect(entity.tags).toEqual({ env: 'prod' });
    expect(entity.includeDatabases).toEqual(['telemetryflow']);
  });
});

describe('MssqlInstanceEntity Edition Helpers', () => {
  it('isAzureSQLDB returns true only for Azure SQL DB edition', () => {
    const entity = new MssqlInstanceEntity();
    entity.engineEdition = EngineEdition.AZURE_SQL_DB;
    expect(entity.isAzureSQLDB()).toBe(true);

    entity.engineEdition = EngineEdition.AZURE_MI;
    expect(entity.isAzureSQLDB()).toBe(false);

    entity.engineEdition = EngineEdition.ENTERPRISE;
    expect(entity.isAzureSQLDB()).toBe(false);

    entity.engineEdition = undefined as unknown as EngineEdition;
    expect(entity.isAzureSQLDB()).toBe(false);
  });

  it('isAzureMI returns true only for Azure Managed Instance edition', () => {
    const entity = new MssqlInstanceEntity();
    entity.engineEdition = EngineEdition.AZURE_MI;
    expect(entity.isAzureMI()).toBe(true);

    entity.engineEdition = EngineEdition.AZURE_SQL_DB;
    expect(entity.isAzureMI()).toBe(false);

    entity.engineEdition = EngineEdition.STANDARD;
    expect(entity.isAzureMI()).toBe(false);
  });

  it('isEnterprise returns true only for Enterprise edition', () => {
    const entity = new MssqlInstanceEntity();
    entity.engineEdition = EngineEdition.ENTERPRISE;
    expect(entity.isEnterprise()).toBe(true);

    entity.engineEdition = EngineEdition.STANDARD;
    expect(entity.isEnterprise()).toBe(false);

    entity.engineEdition = EngineEdition.EXPRESS;
    expect(entity.isEnterprise()).toBe(false);

    entity.engineEdition = EngineEdition.PERSONAL;
    expect(entity.isEnterprise()).toBe(false);
  });
});
