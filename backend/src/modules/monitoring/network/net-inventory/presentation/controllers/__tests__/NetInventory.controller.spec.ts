import { Test, TestingModule } from '@nestjs/testing';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { NetInventoryController } from '../NetInventory.controller';

// ── mock guards (skip auth in unit tests) ────────────────────────────────────
jest.mock('@/modules/auth/guards/jwt-auth.guard', () => ({
  JwtAuthGuard: class { canActivate() { return true; } },
}));
jest.mock('@/modules/auth/guards/permissions.guard', () => ({
  PermissionsGuard: class { canActivate() { return true; } },
}));
jest.mock('@/shared/utils/org-resolver', () => ({
  resolveOrganizationId: jest.fn().mockReturnValue('org-abc'),
}));

// ── import commands / queries after mocks are in place ───────────────────────
import { RegisterDeviceCommand } from '../../../application/commands/RegisterDevice.command';
import { UpdateDeviceCommand } from '../../../application/commands/UpdateDevice.command';
import { DeregisterDeviceCommand } from '../../../application/commands/DeregisterDevice.command';
import { BulkOperateDevicesCommand } from '../../../application/commands/BulkOperateDevices.command';
import { ManageTagsCommand } from '../../../application/commands/ManageTags.command';
import { TestReachabilityCommand, TestReachabilityAdHocCommand } from '../../../application/commands/TestReachability.command';
import { CreateMonitoringRuleCommand } from '../../../application/commands/CreateMonitoringRule.command';
import { UpdateMonitoringRuleCommand } from '../../../application/commands/UpdateMonitoringRule.command';
import { DeleteMonitoringRuleCommand } from '../../../application/commands/DeleteMonitoringRule.command';
import { GetDeviceQuery } from '../../../application/queries/GetDevice.query';
import { ListDevicesQuery } from '../../../application/queries/ListDevices.query';
import { GetFleetStatsQuery, GetFleetStatsByTypeQuery, GetFleetStatsBySiteQuery } from '../../../application/queries/GetFleetStats.query';
import { GetSupportedTypesQuery, GetSupportedVendorsQuery } from '../../../application/queries/GetSupportedTypes.query';
import { RegisterDeviceDto, UpdateDeviceDto, ListDevicesQueryDto, BulkOperationDto, ManageTagsDto, CreateMonitoringRuleDto, UpdateMonitoringRuleDto, TestReachabilityAdHocDto } from '../../dto/request.dto';

// ── helper: build a controller with mocked buses ──────────────────────────────

async function buildController() {
  const commandBus = { execute: jest.fn().mockResolvedValue({ id: 'new-device-id' }) };
  const queryBus = { execute: jest.fn().mockResolvedValue({ items: [], total: 0 }) };

  const module: TestingModule = await Test.createTestingModule({
    controllers: [NetInventoryController],
    providers: [
      { provide: CommandBus, useValue: commandBus },
      { provide: QueryBus, useValue: queryBus },
    ],
  }).compile();

  const controller = module.get<NetInventoryController>(NetInventoryController);
  return { controller, commandBus, queryBus };
}

/** Minimal fake Express request with an embedded user */
function fakeReq() {
  return { user: { organizationId: 'org-abc' } };
}

// ── Static metadata endpoints ─────────────────────────────────────────────────

describe('NetInventoryController — static metadata', () => {
  it('getSupportedTypes() dispatches GetSupportedTypesQuery', async () => {
    // Arrange
    const { controller, queryBus } = await buildController();

    // Act
    await controller.getSupportedTypes();

    // Assert
    expect(queryBus.execute).toHaveBeenCalledWith(expect.any(GetSupportedTypesQuery));
  });

  it('getSupportedVendors() dispatches GetSupportedVendorsQuery', async () => {
    // Arrange
    const { controller, queryBus } = await buildController();

    // Act
    await controller.getSupportedVendors();

    // Assert
    expect(queryBus.execute).toHaveBeenCalledWith(expect.any(GetSupportedVendorsQuery));
  });
});

// ── Stats endpoints ───────────────────────────────────────────────────────────

describe('NetInventoryController — stats', () => {
  it('getStats() dispatches GetFleetStatsQuery with orgId', async () => {
    // Arrange
    const { controller, queryBus } = await buildController();

    // Act
    await controller.getStats(fakeReq());

    // Assert
    expect(queryBus.execute).toHaveBeenCalledWith(expect.any(GetFleetStatsQuery));
  });

  it('getStatsByType() dispatches GetFleetStatsByTypeQuery', async () => {
    // Arrange
    const { controller, queryBus } = await buildController();

    // Act
    await controller.getStatsByType(fakeReq());

    // Assert
    expect(queryBus.execute).toHaveBeenCalledWith(expect.any(GetFleetStatsByTypeQuery));
  });

  it('getStatsBySite() dispatches GetFleetStatsBySiteQuery', async () => {
    // Arrange
    const { controller, queryBus } = await buildController();

    // Act
    await controller.getStatsBySite(fakeReq());

    // Assert
    expect(queryBus.execute).toHaveBeenCalledWith(expect.any(GetFleetStatsBySiteQuery));
  });
});

// ── Device CRUD ───────────────────────────────────────────────────────────────

describe('NetInventoryController — listDevices()', () => {
  it('dispatches ListDevicesQuery with org-scoped filters', async () => {
    // Arrange
    const { controller, queryBus } = await buildController();
    const query: ListDevicesQueryDto = { type: 'router', page: 2, limit: 10 } as any;

    // Act
    await controller.listDevices(fakeReq(), query);

    // Assert
    expect(queryBus.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        filters: expect.objectContaining({ organizationId: 'org-abc', type: 'router', page: 2, limit: 10 }),
      }),
    );
  });
});

describe('NetInventoryController — registerDevice()', () => {
  it('dispatches RegisterDeviceCommand', async () => {
    // Arrange
    const { controller, commandBus } = await buildController();
    const dto: RegisterDeviceDto = {
      name: 'fw-01',
      type: 'firewall',
      vendor: 'Palo Alto',
      ipAddress: '10.0.0.5',
      connectionProtocol: 'api',
    } as any;

    // Act
    await controller.registerDevice(fakeReq(), dto);

    // Assert
    expect(commandBus.execute).toHaveBeenCalledWith(expect.any(RegisterDeviceCommand));
  });

  it('passes ipAddress from DTO to the command', async () => {
    // Arrange
    const { controller, commandBus } = await buildController();
    const dto: RegisterDeviceDto = {
      name: 'fw-02',
      type: 'firewall',
      vendor: 'Cisco',
      ipAddress: '172.16.0.1',
      connectionProtocol: 'snmp-v2c',
    } as any;

    // Act
    await controller.registerDevice(fakeReq(), dto);

    // Assert
    const cmd: RegisterDeviceCommand = commandBus.execute.mock.calls[0][0];
    expect(cmd.ipAddress).toBe('172.16.0.1');
  });
});

describe('NetInventoryController — getDevice()', () => {
  it('dispatches GetDeviceQuery with id and orgId', async () => {
    // Arrange
    const { controller, queryBus } = await buildController();
    queryBus.execute.mockResolvedValue({ id: 'dev-1', tags: [] });

    // Act
    await controller.getDevice(fakeReq(), 'dev-1');

    // Assert
    expect(queryBus.execute).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'dev-1', organizationId: 'org-abc' }),
    );
  });
});

describe('NetInventoryController — updateDevice()', () => {
  it('dispatches UpdateDeviceCommand', async () => {
    // Arrange
    const { controller, commandBus } = await buildController();
    const dto: UpdateDeviceDto = { name: 'renamed' } as any;

    // Act
    await controller.updateDevice(fakeReq(), 'dev-1', dto);

    // Assert
    expect(commandBus.execute).toHaveBeenCalledWith(expect.any(UpdateDeviceCommand));
  });

  it('passes id and orgId to the command', async () => {
    // Arrange
    const { controller, commandBus } = await buildController();

    // Act
    await controller.updateDevice(fakeReq(), 'dev-42', { name: 'x' } as any);

    // Assert
    const cmd: UpdateDeviceCommand = commandBus.execute.mock.calls[0][0];
    expect(cmd.id).toBe('dev-42');
    expect(cmd.organizationId).toBe('org-abc');
  });
});

describe('NetInventoryController — deregisterDevice()', () => {
  it('dispatches DeregisterDeviceCommand with id and orgId', async () => {
    // Arrange
    const { controller, commandBus } = await buildController();
    commandBus.execute.mockResolvedValue(undefined);

    // Act
    await controller.deregisterDevice(fakeReq(), 'dev-99');

    // Assert
    expect(commandBus.execute).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'dev-99', organizationId: 'org-abc' }),
    );
  });
});

// ── Per-device reachability ───────────────────────────────────────────────────

describe('NetInventoryController — reachability', () => {
  it('testDeviceReachability() dispatches TestReachabilityCommand', async () => {
    // Arrange
    const { controller, commandBus } = await buildController();

    // Act
    await controller.testDeviceReachability(fakeReq(), 'dev-1');

    // Assert
    expect(commandBus.execute).toHaveBeenCalledWith(expect.any(TestReachabilityCommand));
  });

  it('testReachabilityAdHoc() dispatches TestReachabilityAdHocCommand', async () => {
    // Arrange
    const { controller, commandBus } = await buildController();
    const dto: TestReachabilityAdHocDto = {
      ipAddress: '8.8.8.8',
      connectionProtocol: 'icmp',
    } as any;

    // Act
    await controller.testReachabilityAdHoc(dto);

    // Assert
    expect(commandBus.execute).toHaveBeenCalledWith(expect.any(TestReachabilityAdHocCommand));
  });
});

// ── Tags ──────────────────────────────────────────────────────────────────────

describe('NetInventoryController — tags', () => {
  it('getTags() queries device and returns tags array', async () => {
    // Arrange
    const { controller, queryBus } = await buildController();
    queryBus.execute.mockResolvedValue({ id: 'dev-1', tags: [{ key: 'env', value: 'prod' }] });

    // Act
    const result = await controller.getTags(fakeReq(), 'dev-1');

    // Assert
    expect(result).toEqual({ items: [{ key: 'env', value: 'prod' }] });
  });

  it('manageTags() dispatches ManageTagsCommand', async () => {
    // Arrange
    const { controller, commandBus } = await buildController();
    const dto: ManageTagsDto = { tags: [{ key: 'tier', value: 'core' }] };

    // Act
    await controller.manageTags(fakeReq(), 'dev-1', dto);

    // Assert
    expect(commandBus.execute).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'dev-1', organizationId: 'org-abc' }),
    );
  });
});

// ── Bulk operations ───────────────────────────────────────────────────────────

describe('NetInventoryController — bulkOperate()', () => {
  it('dispatches BulkOperateDevicesCommand with ids and operation', async () => {
    // Arrange
    const { controller, commandBus } = await buildController();
    const dto: BulkOperationDto = { ids: ['id-1', 'id-2'], operation: 'delete' };

    // Act
    await controller.bulkOperate(fakeReq(), dto);

    // Assert
    expect(commandBus.execute).toHaveBeenCalledWith(
      expect.objectContaining({ ids: ['id-1', 'id-2'], operation: 'delete' }),
    );
  });
});

// ── Monitoring rules ──────────────────────────────────────────────────────────

describe('NetInventoryController — monitoring rules', () => {
  it('createRule() dispatches CreateMonitoringRuleCommand', async () => {
    // Arrange
    const { controller, commandBus } = await buildController();
    const dto: CreateMonitoringRuleDto = {
      metric: 'cpu_usage',
      operator: '>',
      threshold: 90,
      severity: 'critical',
    } as any;

    // Act
    await controller.createRule(fakeReq(), 'dev-1', dto);

    // Assert
    expect(commandBus.execute).toHaveBeenCalledWith(expect.any(CreateMonitoringRuleCommand));
    const cmd: CreateMonitoringRuleCommand = commandBus.execute.mock.calls[0][0];
    expect(cmd.deviceId).toBe('dev-1');
    expect(cmd.metric).toBe('cpu_usage');
  });

  it('updateRule() dispatches UpdateMonitoringRuleCommand', async () => {
    // Arrange
    const { controller, commandBus } = await buildController();
    const dto: UpdateMonitoringRuleDto = { threshold: 80, enabled: false } as any;

    // Act
    await controller.updateRule(fakeReq(), 'rule-99', dto);

    // Assert
    expect(commandBus.execute).toHaveBeenCalledWith(expect.any(UpdateMonitoringRuleCommand));
    const cmd: UpdateMonitoringRuleCommand = commandBus.execute.mock.calls[0][0];
    expect(cmd.ruleId).toBe('rule-99');
  });

  it('deleteRule() dispatches DeleteMonitoringRuleCommand', async () => {
    // Arrange
    const { controller, commandBus } = await buildController();

    // Act
    await controller.deleteRule(fakeReq(), 'rule-42');

    // Assert
    expect(commandBus.execute).toHaveBeenCalledWith(
      expect.objectContaining({ ruleId: 'rule-42' }),
    );
  });

  it('listRules() returns an empty items stub', async () => {
    // Arrange
    const { controller } = await buildController();

    // Act
    const result = await controller.listRules();

    // Assert
    expect(result).toEqual({ items: [] });
  });
});
