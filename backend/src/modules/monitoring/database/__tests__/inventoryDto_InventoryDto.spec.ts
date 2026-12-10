/**
 * db-inventory Presentation DTOs — Validation Behavior Tests
 *
 * Focus: class-validator + class-transformer runtime validation (NOT getter/setter
 * smoke tests, which are already covered by InventoryDtos.spec.ts).
 *
 * Validates:
 *  - Required-field enforcement (RegisterInstanceDto, CreateMonitoringRuleDto, etc.)
 *  - Enum constraint enforcement (DatabaseTypeEnum, ProviderEnum, etc.)
 *  - Type coercion (@IsInt, @IsNumber, @Type(() => Number))
 *  - Pagination bounds (@Min/@Max on ListInstancesQueryDto)
 *  - Array shape (@IsArray @IsUUID each on BulkOperationDto)
 *
 * Uses plainToInstance + validate to simulate the ValidationPipe.
 */
import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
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

const ORG_UUID = 'a0000000-0000-4000-8000-000000000001';
const INST_UUID = 'b0000000-0000-4000-8000-000000000002';

async function errors(dto: any): Promise<string[]> {
  const result = await validate(dto, { whitelist: true });
  return result.flatMap((r) => Object.keys(r.constraints ?? {}));
}

describe('Inventory DTO — class-validator enforcement', () => {
  describe('RegisterInstanceDto', () => {
    const valid: any = {
      type: 'postgresql',
      name: 'prod-db',
      host: 'db.example.com',
      port: 5432,
      connection_config: { ssl: true },
    };

    it('passes validation with all required fields', async () => {
      const dto = plainToInstance(RegisterInstanceDto, valid);
      expect(await errors(dto)).toEqual([]);
    });

    it('rejects when type is not a known DatabaseType', async () => {
      const dto = plainToInstance(RegisterInstanceDto, { ...valid, type: 'foo-db' });
      expect(await errors(dto)).toContain('isEnum');
    });

    it('rejects when name is missing', async () => {
      const { name, ...rest } = valid;
      const dto = plainToInstance(RegisterInstanceDto, rest);
      expect(await errors(dto)).toContain('isString');
    });

    it('rejects when host is missing', async () => {
      const { host, ...rest } = valid;
      const dto = plainToInstance(RegisterInstanceDto, rest);
      expect(await errors(dto)).toContain('isString');
    });

    it('rejects when port is a string after plain mapping (no @Type)', async () => {
      const dto = plainToInstance(RegisterInstanceDto, { ...valid, port: '5432' });
      expect(await errors(dto)).toContain('isInt');
    });

    it('rejects when connection_config is missing', async () => {
      const { connection_config, ...rest } = valid;
      const dto = plainToInstance(RegisterInstanceDto, rest);
      expect(await errors(dto)).toContain('isObject');
    });

    it('rejects when tags is not an array', async () => {
      const dto = plainToInstance(RegisterInstanceDto, { ...valid, tags: 'oops' });
      expect(await errors(dto)).toContain('isArray');
    });

    it('accepts valid optional environment enum value', async () => {
      const dto = plainToInstance(RegisterInstanceDto, { ...valid, environment: 'production' });
      expect(await errors(dto)).toEqual([]);
    });

    it('rejects invalid environment value', async () => {
      const dto = plainToInstance(RegisterInstanceDto, { ...valid, environment: 'prod-ish' });
      expect(await errors(dto)).toContain('isEnum');
    });
  });

  describe('UpdateInstanceDto', () => {
    it('passes validation with no fields (all optional)', async () => {
      const dto = plainToInstance(UpdateInstanceDto, {});
      expect(await errors(dto)).toEqual([]);
    });

    it('rejects invalid type enum', async () => {
      const dto = plainToInstance(UpdateInstanceDto, { type: 'mystery' });
      expect(await errors(dto)).toContain('isEnum');
    });

    it('rejects non-integer port', async () => {
      const dto = plainToInstance(UpdateInstanceDto, { port: 5.5 });
      expect(await errors(dto)).toContain('isInt');
    });
  });

  describe('ListInstancesQueryDto', () => {
    it('defaults page=1 and page_size=20', () => {
      const dto = plainToInstance(ListInstancesQueryDto, {});
      expect(dto.page).toBe(1);
      expect(dto.page_size).toBe(20);
    });

    it('coerces string page to number via @Type', () => {
      const dto = plainToInstance(ListInstancesQueryDto, { page: '3', page_size: '10' });
      expect(dto.page).toBe(3);
      expect(dto.page_size).toBe(10);
    });

    it('rejects page < 1', async () => {
      const dto = plainToInstance(ListInstancesQueryDto, { page: 0 });
      expect(await errors(dto)).toContain('min');
    });

    it('rejects page_size > 100', async () => {
      const dto = plainToInstance(ListInstancesQueryDto, { page_size: 101 });
      expect(await errors(dto)).toContain('max');
    });

    it('accepts ASC/DESC sort_dir', async () => {
      const a = plainToInstance(ListInstancesQueryDto, { sort_dir: 'ASC' });
      const d = plainToInstance(ListInstancesQueryDto, { sort_dir: 'DESC' });
      expect(await errors(a)).toEqual([]);
      expect(await errors(d)).toEqual([]);
    });
  });

  describe('TestConnectionAdHocDto', () => {
    it('passes validation with type + connection_config', async () => {
      const dto = plainToInstance(TestConnectionAdHocDto, {
        type: 'mysql', connection_config: { host: 'h' },
      });
      expect(await errors(dto)).toEqual([]);
    });

    it('rejects invalid type enum', async () => {
      const dto = plainToInstance(TestConnectionAdHocDto, {
        type: 'nope', connection_config: {},
      });
      expect(await errors(dto)).toContain('isEnum');
    });
  });

  describe('AgentRegisterDto', () => {
    it('passes validation with required fields', async () => {
      const dto = plainToInstance(AgentRegisterDto, {
        type: 'postgresql', host: 'h', port: 5432, agent_id: 'agent-1',
      });
      expect(await errors(dto)).toEqual([]);
    });

    it('rejects when agent_id missing', async () => {
      const dto = plainToInstance(AgentRegisterDto, {
        type: 'postgresql', host: 'h', port: 5432,
      });
      expect(await errors(dto)).toContain('isString');
    });

    it('rejects non-int port', async () => {
      const dto = plainToInstance(AgentRegisterDto, {
        type: 'postgresql', host: 'h', port: 'x', agent_id: 'a',
      });
      expect(await errors(dto)).toContain('isInt');
    });
  });

  describe('AgentSyncDto', () => {
    it('passes with no fields', async () => {
      const dto = plainToInstance(AgentSyncDto, {});
      expect(await errors(dto)).toEqual([]);
    });

    it('rejects invalid status enum', async () => {
      const dto = plainToInstance(AgentSyncDto, { status: 'bogus' });
      expect(await errors(dto)).toContain('isEnum');
    });
  });

  describe('UpdateStatusDto', () => {
    it('rejects when status missing', async () => {
      const dto = plainToInstance(UpdateStatusDto, {});
      expect(await errors(dto)).toContain('isEnum');
    });

    it('rejects invalid status enum value', async () => {
      const dto = plainToInstance(UpdateStatusDto, { status: 'sunny' });
      expect(await errors(dto)).toContain('isEnum');
    });

    it('accepts valid status enum + maintenance_until ISO', async () => {
      const dto = plainToInstance(UpdateStatusDto, {
        status: 'maintenance',
        maintenance_until: '2026-12-31T00:00:00.000Z',
      });
      expect(await errors(dto)).toEqual([]);
    });

    it('rejects non-ISO maintenance_until', async () => {
      const dto = plainToInstance(UpdateStatusDto, {
        status: 'maintenance', maintenance_until: 'tomorrow',
      });
      expect(await errors(dto)).toContain('isDateString');
    });
  });

  describe('BulkOperationDto', () => {
    it('passes validation with valid payload', async () => {
      const dto = plainToInstance(BulkOperationDto, {
        operation: 'activate',
        instance_ids: [INST_UUID, ORG_UUID],
        payload: { force: true },
      });
      expect(await errors(dto)).toEqual([]);
    });

    it('rejects when instance_ids contains non-UUID', async () => {
      const dto = plainToInstance(BulkOperationDto, {
        operation: 'x', instance_ids: ['not-a-uuid'], payload: {},
      });
      expect(await errors(dto)).toContain('isUuid');
    });

    it('rejects when operation missing', async () => {
      const dto = plainToInstance(BulkOperationDto, {
        instance_ids: [INST_UUID], payload: {},
      });
      expect(await errors(dto)).toContain('isString');
    });

    it('rejects when payload missing', async () => {
      const dto = plainToInstance(BulkOperationDto, {
        operation: 'x', instance_ids: [INST_UUID],
      });
      expect(await errors(dto)).toContain('isObject');
    });
  });

  describe('ManageTagsDto', () => {
    it('rejects when tags is missing', async () => {
      const dto = plainToInstance(ManageTagsDto, {});
      expect(await errors(dto)).toContain('isArray');
    });
  });

  describe('CreateMonitoringRuleDto', () => {
    const valid: any = {
      metric_name: 'cpu_usage',
      operator: 'gt',
      threshold: 80,
    };

    it('passes validation with required fields', async () => {
      const dto = plainToInstance(CreateMonitoringRuleDto, valid);
      expect(await errors(dto)).toEqual([]);
    });

    it('rejects invalid operator enum', async () => {
      const dto = plainToInstance(CreateMonitoringRuleDto, { ...valid, operator: 'approx' });
      expect(await errors(dto)).toContain('isEnum');
    });

    it('rejects non-number threshold', async () => {
      const dto = plainToInstance(CreateMonitoringRuleDto, { ...valid, threshold: '80' });
      expect(await errors(dto)).toContain('isNumber');
    });

    it('rejects when metric_name missing', async () => {
      const { metric_name, ...rest } = valid;
      const dto = plainToInstance(CreateMonitoringRuleDto, rest);
      expect(await errors(dto)).toContain('isString');
    });

    it('accepts optional severity enum', async () => {
      const dto = plainToInstance(CreateMonitoringRuleDto, { ...valid, severity: 'critical' });
      expect(await errors(dto)).toEqual([]);
    });

    it('rejects invalid severity enum', async () => {
      const dto = plainToInstance(CreateMonitoringRuleDto, { ...valid, severity: 'loud' });
      expect(await errors(dto)).toContain('isEnum');
    });

    it('accepts notification_channel_ids as UUID array', async () => {
      const dto = plainToInstance(CreateMonitoringRuleDto, {
        ...valid,
        notification_channel_ids: [ORG_UUID],
      });
      expect(await errors(dto)).toEqual([]);
    });

    it('rejects notification_channel_ids with non-UUID entries', async () => {
      const dto = plainToInstance(CreateMonitoringRuleDto, {
        ...valid,
        notification_channel_ids: ['not-uuid'],
      });
      expect(await errors(dto)).toContain('isUuid');
    });
  });

  describe('UpdateMonitoringRuleDto', () => {
    it('passes with no fields (all optional)', async () => {
      const dto = plainToInstance(UpdateMonitoringRuleDto, {});
      expect(await errors(dto)).toEqual([]);
    });

    it('rejects non-boolean enabled', async () => {
      const dto = plainToInstance(UpdateMonitoringRuleDto, { enabled: 'yes' });
      expect(await errors(dto)).toContain('isBoolean');
    });

    it('rejects invalid operator enum', async () => {
      const dto = plainToInstance(UpdateMonitoringRuleDto, { operator: 'maybe' });
      expect(await errors(dto)).toContain('isEnum');
    });
  });
});
