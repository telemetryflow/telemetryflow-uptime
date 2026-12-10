import 'reflect-metadata';
import { CreateCredentialDto } from '../db-aws-rds-postgresql/presentation/dto/create-credential.dto';
import { UpdateCredentialDto } from '../db-aws-rds-postgresql/presentation/dto/update-credential.dto';
import { RegisterRdsPgInstanceDto } from '../db-aws-rds-postgresql/presentation/dto/register-instance.dto';
import { UpdateRdsPgInstanceDto } from '../db-aws-rds-postgresql/presentation/dto/update-instance.dto';
import { DiscoverInstancesQueryDto } from '../db-aws-rds-postgresql/presentation/dto/discover-instances-query.dto';
import { OverviewQueryDto } from '../db-aws-rds-postgresql/presentation/dto/overview-query.dto';
import { QueryEventsDto } from '../db-aws-rds-postgresql/presentation/dto/query-events.dto';
import { QueryMetricsDto } from '../db-aws-rds-postgresql/presentation/dto/query-metrics.dto';
import { QueryPerformanceInsightsDto } from '../db-aws-rds-postgresql/presentation/dto/query-performance-insights.dto';
import { QueryQueriesDto } from '../db-aws-rds-postgresql/presentation/dto/query-queries.dto';

describe('AWS RDS PostgreSQL DTOs', () => {
  // --------------------------------------------------------------------------
  // CreateCredentialDto
  // --------------------------------------------------------------------------

  describe('CreateCredentialDto', () => {
    it('should instantiate with all properties', () => {
      const dto = new CreateCredentialDto();
      dto.name = 'prod-cred';
      dto.credentialType = 'access_key';
      dto.accessKeyId = '***REDACTED-AWS-KEY***';
      dto.secretAccessKey = 'secret';
      dto.roleArn = 'arn:aws:iam::123:role/Role';
      dto.externalId = 'ext-id';
      dto.region = 'us-east-1';
      dto.workspaceId = '11111111-1111-1111-1111-111111111111';

      expect(dto.name).toBe('prod-cred');
      expect(dto.credentialType).toBe('access_key');
      expect(dto.accessKeyId).toBe('***REDACTED-AWS-KEY***');
      expect(dto.secretAccessKey).toBe('secret');
      expect(dto.roleArn).toBe('arn:aws:iam::123:role/Role');
      expect(dto.externalId).toBe('ext-id');
      expect(dto.region).toBe('us-east-1');
      expect(dto.workspaceId).toBe('11111111-1111-1111-1111-111111111111');
    });

    it('should support role_assumption credential type', () => {
      const dto = new CreateCredentialDto();
      dto.name = 'role-cred';
      dto.credentialType = 'role_assumption';
      dto.roleArn = 'arn:aws:iam::123:role/Role';
      dto.externalId = 'ext';
      dto.region = 'eu-west-1';

      expect(dto.credentialType).toBe('role_assumption');
    });

    it('should leave optional fields undefined by default', () => {
      const dto = new CreateCredentialDto();
      dto.name = 'minimal';
      dto.credentialType = 'access_key';
      dto.region = 'us-east-1';

      expect(dto.accessKeyId).toBeUndefined();
      expect(dto.secretAccessKey).toBeUndefined();
      expect(dto.roleArn).toBeUndefined();
      expect(dto.externalId).toBeUndefined();
      expect(dto.workspaceId).toBeUndefined();
    });
  });

  // --------------------------------------------------------------------------
  // UpdateCredentialDto
  // --------------------------------------------------------------------------

  describe('UpdateCredentialDto', () => {
    it('should instantiate with partial properties', () => {
      const dto = new UpdateCredentialDto();
      dto.name = 'updated';
      dto.region = 'us-west-2';

      expect(dto.name).toBe('updated');
      expect(dto.region).toBe('us-west-2');
      expect(dto.accessKeyId).toBeUndefined();
    });

    it('should allow setting all optional fields', () => {
      const dto = new UpdateCredentialDto();
      dto.name = 'n';
      dto.accessKeyId = 'AKID';
      dto.secretAccessKey = 'sec';
      dto.roleArn = 'arn';
      dto.externalId = 'eid';
      dto.region = 'us-east-1';

      expect(dto).toEqual({
        name: 'n',
        accessKeyId: 'AKID',
        secretAccessKey: 'sec',
        roleArn: 'arn',
        externalId: 'eid',
        region: 'us-east-1',
      });
    });
  });

  // --------------------------------------------------------------------------
  // RegisterRdsPgInstanceDto
  // --------------------------------------------------------------------------

  describe('RegisterRdsPgInstanceDto', () => {
    it('should instantiate with required and optional fields', () => {
      const dto = new RegisterRdsPgInstanceDto();
      dto.credentialId = '11111111-1111-1111-1111-111111111111';
      dto.dbInstanceIdentifier = 'pg-prod-1';
      dto.displayName = 'PG Primary';
      dto.agentConnectionId = 'agent-conn-1';
      dto.workspaceId = '22222222-2222-2222-2222-222222222222';

      expect(dto.credentialId).toBe('11111111-1111-1111-1111-111111111111');
      expect(dto.dbInstanceIdentifier).toBe('pg-prod-1');
      expect(dto.displayName).toBe('PG Primary');
      expect(dto.agentConnectionId).toBe('agent-conn-1');
      expect(dto.workspaceId).toBe('22222222-2222-2222-2222-222222222222');
    });

    it('should leave optional fields undefined by default', () => {
      const dto = new RegisterRdsPgInstanceDto();
      dto.credentialId = '11111111-1111-1111-1111-111111111111';
      dto.dbInstanceIdentifier = 'pg-1';

      expect(dto.displayName).toBeUndefined();
      expect(dto.agentConnectionId).toBeUndefined();
      expect(dto.workspaceId).toBeUndefined();
    });
  });

  // --------------------------------------------------------------------------
  // UpdateRdsPgInstanceDto
  // --------------------------------------------------------------------------

  describe('UpdateRdsPgInstanceDto', () => {
    it('should instantiate with partial properties', () => {
      const dto = new UpdateRdsPgInstanceDto();
      dto.displayName = 'Renamed';
      dto.collectionEnabled = false;
      dto.agentConnectionId = 'conn-2';

      expect(dto.displayName).toBe('Renamed');
      expect(dto.collectionEnabled).toBe(false);
      expect(dto.agentConnectionId).toBe('conn-2');
    });

    it('should leave all fields undefined by default', () => {
      const dto = new UpdateRdsPgInstanceDto();
      expect(dto.displayName).toBeUndefined();
      expect(dto.collectionEnabled).toBeUndefined();
      expect(dto.agentConnectionId).toBeUndefined();
    });
  });

  // --------------------------------------------------------------------------
  // DiscoverInstancesQueryDto
  // --------------------------------------------------------------------------

  describe('DiscoverInstancesQueryDto', () => {
    it('should instantiate with credentialId', () => {
      const dto = new DiscoverInstancesQueryDto();
      dto.credentialId = '33333333-3333-3333-3333-333333333333';
      expect(dto.credentialId).toBe('33333333-3333-3333-3333-333333333333');
    });
  });

  // --------------------------------------------------------------------------
  // OverviewQueryDto
  // --------------------------------------------------------------------------

  describe('OverviewQueryDto', () => {
    it('should instantiate with start and end', () => {
      const dto = new OverviewQueryDto();
      dto.start = '2025-01-01T00:00:00Z';
      dto.end = '2025-01-02T00:00:00Z';

      expect(dto.start).toBe('2025-01-01T00:00:00Z');
      expect(dto.end).toBe('2025-01-02T00:00:00Z');
    });

    it('should leave fields undefined by default', () => {
      const dto = new OverviewQueryDto();
      expect(dto.start).toBeUndefined();
      expect(dto.end).toBeUndefined();
    });
  });

  // --------------------------------------------------------------------------
  // QueryEventsDto
  // --------------------------------------------------------------------------

  describe('QueryEventsDto', () => {
    it('should instantiate with all fields', () => {
      const dto = new QueryEventsDto();
      dto.page = 2;
      dto.limit = 50;
      dto.eventCategory = 'failover';
      dto.timeStart = '2025-01-01T00:00:00Z';
      dto.timeEnd = '2025-01-02T00:00:00Z';

      expect(dto.page).toBe(2);
      expect(dto.limit).toBe(50);
      expect(dto.eventCategory).toBe('failover');
      expect(dto.timeStart).toBe('2025-01-01T00:00:00Z');
      expect(dto.timeEnd).toBe('2025-01-02T00:00:00Z');
    });

    it('should leave all fields undefined by default', () => {
      const dto = new QueryEventsDto();
      expect(dto.page).toBeUndefined();
      expect(dto.limit).toBeUndefined();
      expect(dto.eventCategory).toBeUndefined();
      expect(dto.timeStart).toBeUndefined();
      expect(dto.timeEnd).toBeUndefined();
    });
  });

  // --------------------------------------------------------------------------
  // QueryMetricsDto
  // --------------------------------------------------------------------------

  describe('QueryMetricsDto', () => {
    it('should instantiate with all fields', () => {
      const dto = new QueryMetricsDto();
      dto.metricNames = 'CPUUtilization,FreeableMemory';
      dto.start = '2025-01-01T00:00:00Z';
      dto.end = '2025-01-02T00:00:00Z';
      dto.step = '1h';
      dto.source = 'cloudwatch';

      expect(dto.metricNames).toBe('CPUUtilization,FreeableMemory');
      expect(dto.start).toBe('2025-01-01T00:00:00Z');
      expect(dto.end).toBe('2025-01-02T00:00:00Z');
      expect(dto.step).toBe('1h');
      expect(dto.source).toBe('cloudwatch');
    });

    it('should support each step enum value', () => {
      for (const step of ['1m', '1h', '1d'] as const) {
        const dto = new QueryMetricsDto();
        dto.step = step;
        expect(dto.step).toBe(step);
      }
    });
  });

  // --------------------------------------------------------------------------
  // QueryPerformanceInsightsDto
  // --------------------------------------------------------------------------

  describe('QueryPerformanceInsightsDto', () => {
    it('should instantiate with all fields', () => {
      const dto = new QueryPerformanceInsightsDto();
      dto.start = '2025-01-01T00:00:00Z';
      dto.end = '2025-01-02T00:00:00Z';
      dto.dimensionGroup = 'db.sql';

      expect(dto.start).toBe('2025-01-01T00:00:00Z');
      expect(dto.end).toBe('2025-01-02T00:00:00Z');
      expect(dto.dimensionGroup).toBe('db.sql');
    });

    it('should leave fields undefined by default', () => {
      const dto = new QueryPerformanceInsightsDto();
      expect(dto.start).toBeUndefined();
      expect(dto.end).toBeUndefined();
      expect(dto.dimensionGroup).toBeUndefined();
    });
  });

  // --------------------------------------------------------------------------
  // QueryQueriesDto
  // --------------------------------------------------------------------------

  describe('QueryQueriesDto', () => {
    it('should instantiate with all fields', () => {
      const dto = new QueryQueriesDto();
      dto.page = 1;
      dto.limit = 25;
      dto.sortBy = 'meanExecTimeMs';
      dto.sortOrder = 'desc';
      dto.timeStart = '2025-01-01T00:00:00Z';
      dto.timeEnd = '2025-01-02T00:00:00Z';
      dto.minLatencyMs = 100;
      dto.databaseName = 'appdb';
      dto.user = 'app_user';

      expect(dto.page).toBe(1);
      expect(dto.limit).toBe(25);
      expect(dto.sortBy).toBe('meanExecTimeMs');
      expect(dto.sortOrder).toBe('desc');
      expect(dto.timeStart).toBe('2025-01-01T00:00:00Z');
      expect(dto.timeEnd).toBe('2025-01-02T00:00:00Z');
      expect(dto.minLatencyMs).toBe(100);
      expect(dto.databaseName).toBe('appdb');
      expect(dto.user).toBe('app_user');
    });

    it('should support both asc and desc sort orders', () => {
      const asc = new QueryQueriesDto();
      asc.sortOrder = 'asc';
      const desc = new QueryQueriesDto();
      desc.sortOrder = 'desc';

      expect(asc.sortOrder).toBe('asc');
      expect(desc.sortOrder).toBe('desc');
    });

    it('should leave all fields undefined by default', () => {
      const dto = new QueryQueriesDto();
      expect(dto.page).toBeUndefined();
      expect(dto.limit).toBeUndefined();
      expect(dto.sortBy).toBeUndefined();
      expect(dto.sortOrder).toBeUndefined();
      expect(dto.minLatencyMs).toBeUndefined();
      expect(dto.databaseName).toBeUndefined();
      expect(dto.user).toBeUndefined();
    });
  });
});
