import { Test, TestingModule } from '@nestjs/testing';
import { AuditLogController } from '../presentation/controllers/AuditLog.controller';
import { AuditService } from '../../audit/audit.service';

describe('AuditLogController', () => {
  let controller: AuditLogController;
  let auditService: AuditService;

  beforeEach(async () => {
    const mockAuditService = {
      query: jest.fn().mockResolvedValue([]),
      getById: jest.fn().mockResolvedValue({}),
      count: jest.fn().mockResolvedValue(0),
      countFiltered: jest.fn().mockResolvedValue({ count: 0 }),
      getStatistics: jest.fn().mockResolvedValue({}),
      export: jest.fn().mockResolvedValue(''),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuditLogController],
      providers: [
        {
          provide: AuditService,
          useValue: mockAuditService,
        },
      ],
    }).compile();

    controller = module.get<AuditLogController>(AuditLogController);
    auditService = module.get<AuditService>(AuditService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should have auditService', () => {
    expect(auditService).toBeDefined();
  });

  // Every call is tenant-scoped to the caller's JWT organization (IDOR guard).
  const req = { user: { organizationId: 'org-1' } } as any;

  describe('list', () => {
    it('should call auditService.query scoped to the caller org', async () => {
      await controller.list(req, 10, 0, 'user-123', 'CREATE');

      expect(auditService.query).toHaveBeenCalledWith({
        organizationId: 'org-1',
        includeSystemRows: false,
        limit: 10,
        offset: 0,
        userId: 'user-123',
        action: 'CREATE',
      });
    });

    it('should use default values when parameters are not provided', async () => {
      await controller.list(req);

      expect(auditService.query).toHaveBeenCalledWith({
        organizationId: 'org-1',
        includeSystemRows: false,
        limit: 50,
        offset: 0,
        userId: undefined,
        action: undefined,
      });
    });
  });

  describe('get', () => {
    it('should call auditService.getById scoped to the caller org', async () => {
      const id = 'audit-123';
      await controller.get(req, id);

      expect(auditService.getById).toHaveBeenCalledWith(id, 'org-1', false);
    });
  });

  describe('count', () => {
    it('should call auditService.countFiltered scoped to the caller org', async () => {
      await controller.count(req);

      expect(auditService.countFiltered).toHaveBeenCalledWith({
        organizationId: 'org-1',
        includeSystemRows: false,
      });
    });
  });

  describe('statistics', () => {
    it('should call auditService.getStatistics scoped to the caller org', async () => {
      await controller.statistics(req);

      expect(auditService.getStatistics).toHaveBeenCalledWith({
        organizationId: 'org-1',
        includeSystemRows: false,
      });
    });
  });

  describe('export', () => {
    it('should call auditService.export scoped to the caller org', async () => {
      const format = 'csv';
      await controller.export(req, format);

      expect(auditService.export).toHaveBeenCalledWith(format, 'org-1', false);
    });
  });

  describe('tenant isolation', () => {
    const calls: Array<[string, (c: AuditLogController, r: any) => Promise<unknown>]> = [
      ['list', (c, r) => c.list(r)],
      ['get', (c, r) => c.get(r, 'audit-123')],
      ['count', (c, r) => c.count(r)],
      ['statistics', (c, r) => c.statistics(r)],
      ['export', (c, r) => c.export(r, 'json')],
    ];

    it.each(calls)('%s refuses a user with no organization', async (_name, call) => {
      await expect(call(controller, { user: { roles: ['Demo'] } })).rejects.toThrow(
        'no organization scope',
      );
    });

    it('shows org-less system rows to platform roles only', async () => {
      await controller.count({ user: { organizationId: 'org-1', roles: ['Super Administrator'] } } as any);

      expect(auditService.countFiltered).toHaveBeenLastCalledWith({
        organizationId: 'org-1',
        includeSystemRows: true,
      });
    });
  });
});
