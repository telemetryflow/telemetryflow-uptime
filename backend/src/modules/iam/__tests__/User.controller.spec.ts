import { Test, TestingModule } from '@nestjs/testing';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { UserController } from '../presentation/controllers/User.controller';

describe('UserController', () => {
  let controller: UserController;
  let commandBus: jest.Mocked<CommandBus>;
  let queryBus: jest.Mocked<QueryBus>;

  const mockReq = {
    user: {
      userId: 'req-user',
      organizationId: 'org-123',
      roles: ['Super Administrator'],
    },
  };

  beforeEach(async () => {
    const mockCommandBus = { execute: jest.fn() };
    const mockQueryBus = { execute: jest.fn().mockResolvedValue([]) };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [UserController],
      providers: [
        { provide: CommandBus, useValue: mockCommandBus },
        { provide: QueryBus, useValue: mockQueryBus },
      ],
    }).compile();

    controller = module.get<UserController>(UserController);
    commandBus = module.get(CommandBus);
    queryBus = module.get(QueryBus);
  });

  describe('create', () => {
    it('should create a user', async () => {
      const dto = {
        email: 'test@telemetryflow.id',
        password: 'Password123!',
        firstName: 'John',
        lastName: 'Doe',
      };

      commandBus.execute.mockResolvedValue({ userId: 'user-123', emailVerificationRequired: false });

      const result = await controller.create(mockReq as any, dto as any);
      expect(result).toEqual({ id: 'user-123' });
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
    });
  });

  describe('list', () => {
    it('should return all users', async () => {
      const result = [{ id: 'user-123', email: 'test@telemetryflow.id' }];
      queryBus.execute.mockResolvedValue(result);

      expect(await controller.list(mockReq as any)).toEqual(result);
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
    });
  });

  describe('get', () => {
    it('should return a user by id', async () => {
      const result = { id: 'user-123', email: 'test@telemetryflow.id' };
      queryBus.execute.mockResolvedValue(result);

      expect(await controller.get({ user: { organizationId: 'org-1', roles: ['super_admin'] } } as any, 'user-123')).toEqual(result);
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
    });
  });

  describe('update', () => {
    it('should update a user', async () => {
      const dto = { firstName: 'Jane' };
      commandBus.execute.mockResolvedValue(undefined);

      await controller.update(mockReq as any, 'user-123', dto as any);
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
    });
  });

  describe('delete', () => {
    it('should delete a user', async () => {
      commandBus.execute.mockResolvedValue(undefined);

      await controller.delete(mockReq as any, 'user-123');
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
    });
  });

  describe('assignRole', () => {
    it('should assign role to user', async () => {
      commandBus.execute.mockResolvedValue(undefined);

      await controller.assignRole(mockReq as any, 'user-123', { roleId: 'role-123' } as any);
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
    });
  });

  describe('revokeRole', () => {
    it('should revoke role from user', async () => {
      commandBus.execute.mockResolvedValue(undefined);

      await controller.revokeRole(mockReq as any, 'user-123', 'role-123');
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
    });
  });
});
