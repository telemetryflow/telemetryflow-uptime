import { Test, TestingModule } from '@nestjs/testing';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { RoleController } from '../presentation/controllers/Role.controller';
import { CreateRoleDto } from '../presentation/dto/Role.dto';

describe('RoleController', () => {
  let controller: RoleController;
  let commandBus: jest.Mocked<CommandBus>;
  let queryBus: jest.Mocked<QueryBus>;

  beforeEach(async () => {
    const mockCommandBus = {
      execute: jest.fn(),
    };

    const mockQueryBus = {
      execute: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [RoleController],
      providers: [
        {
          provide: CommandBus,
          useValue: mockCommandBus,
        },
        {
          provide: QueryBus,
          useValue: mockQueryBus,
        },
      ],
    }).compile();

    controller = module.get<RoleController>(RoleController);
    commandBus = module.get(CommandBus);
    queryBus = module.get(QueryBus);
  });

  // Platform admin bypasses org/tenant scoping — lets these tests exercise the
  // cross-tenant-capable paths (create a global role, list all roles).
  const platformReq = {
    user: { roles: ['Super Administrator'], organizationId: 'org-1' },
  } as any;

  describe('create', () => {
    it('should create a role', async () => {
      const dto: CreateRoleDto = {
        name: 'Admin',
        description: 'Admin role',
        permissionIds: [],
      };

      const expectedResult = {
        id: '123',
        name: 'Admin',
        description: 'Admin role',
        permissionIds: [],
        isSystemRole: false,
        tenantId: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      commandBus.execute.mockResolvedValue(expectedResult);

      const result = await controller.create(platformReq, dto);

      expect(result).toEqual(expectedResult);
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
    });
  });

  describe('list', () => {
    it('should list roles', async () => {
      const expectedResult = [
        {
          id: '123',
          name: 'Admin',
          description: 'Admin role',
          permissionIds: [],
          isSystemRole: false,
          tenantId: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];

      queryBus.execute.mockResolvedValue(expectedResult);

      const result = await controller.list(platformReq, {});

      expect(result).toEqual(expectedResult);
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
    });
  });

  // A non-platform caller with roles:read (e.g. Administrator). Roles carry no
  // tenant column here, so every role is a tenant-less global/system role.
  const nonPlatformReq = {
    user: { roles: ['Administrator'], organizationId: 'org-1' },
  } as any;

  // Read-scope guard (loadRoleForRead) — drives the Permission Matrix. The read
  // GETs must expose the shared system-role catalog to any roles:read caller,
  // while keeping internal/management roles hidden from non-platform actors.
  describe('getPermissions (read scope)', () => {
    it('returns a tenant-less system role\'s permissions to a non-platform caller (matrix fix)', async () => {
      const perms = [{ id: 'p1' }, { id: 'p2' }];
      queryBus.execute.mockResolvedValue({
        id: 'r1',
        name: 'Viewer',
        tenantId: undefined,
        permissions: perms,
      });

      const result = await controller.getPermissions(nonPlatformReq, 'r1');

      expect(result).toEqual(perms);
    });

    it('hides internal/management roles from non-platform callers (404, not probeable)', async () => {
      queryBus.execute.mockResolvedValue({
        id: 'rsh',
        name: 'Super Human',
        tenantId: undefined,
        permissions: [{ id: 'p1' }],
      });

      await expect(
        controller.getPermissions(nonPlatformReq, 'rsh'),
      ).rejects.toThrow('Role not found');
    });

    it('lets a platform admin read an internal role\'s permissions', async () => {
      const perms = [{ id: 'p1' }];
      queryBus.execute.mockResolvedValue({
        id: 'rsh',
        name: 'Super Human',
        tenantId: undefined,
        permissions: perms,
      });

      const result = await controller.getPermissions(platformReq, 'rsh');

      expect(result).toEqual(perms);
    });
  });

  describe('getById (read scope)', () => {
    it('returns a tenant-less system role to a non-platform caller', async () => {
      const role = {
        id: 'r1',
        name: 'Developer',
        tenantId: undefined,
        permissions: [],
      };
      queryBus.execute.mockResolvedValue(role);

      const result = await controller.getById(nonPlatformReq, 'r1');

      expect(result).toEqual(role);
    });
  });
});
