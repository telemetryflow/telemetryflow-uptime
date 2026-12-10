import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { AuditController } from '../presentation/controllers/Audit.controller';
import { AuditService } from '../audit.service';

// ── mock AuditService ─────────────────────────────────────────────────────────

type AuditServiceMock = {
  query: jest.Mock;
  countFiltered: jest.Mock;
  count: jest.Mock;
  getStatistics: jest.Mock;
  getGraphData: jest.Mock;
  export: jest.Mock;
  getById: jest.Mock;
};

function makeAuditServiceMock(): AuditServiceMock {
  return {
    query: jest.fn().mockResolvedValue([]),
    countFiltered: jest.fn().mockResolvedValue({ count: 0 }),
    count: jest.fn().mockResolvedValue({ count: 0 }),
    getStatistics: jest.fn().mockResolvedValue([]),
    getGraphData: jest.fn().mockResolvedValue({ series: [] }),
    export: jest.fn().mockResolvedValue([]),
    getById: jest.fn().mockResolvedValue(null),
  };
}

const REQ = { user: { organizationId: 'org-1' } };

// ── test setup ────────────────────────────────────────────────────────────────

async function buildModule(): Promise<{
  controller: AuditController;
  auditService: AuditServiceMock;
}> {
  const auditService = makeAuditServiceMock();

  const module: TestingModule = await Test.createTestingModule({
    controllers: [AuditController],
    providers: [{ provide: AuditService, useValue: auditService }],
  })
    .overrideGuard(require('../../auth/guards/jwt-auth.guard').JwtAuthGuard)
    .useValue({ canActivate: () => true })
    .compile();

  const controller = module.get<AuditController>(AuditController);
  return { controller, auditService };
}

// ── tests ─────────────────────────────────────────────────────────────────────

describe('AuditController', () => {

  // ── listLogs() ───────────────────────────────────────────────────────────────

  describe('listLogs()', () => {
    it('should return paginated result with data, total, page, and page_size', async () => {
      const { controller, auditService } = await buildModule();
      const mockRows = [{ id: 'log-1', action: 'login' }, { id: 'log-2', action: 'logout' }];
      auditService.query.mockResolvedValue(mockRows);
      auditService.countFiltered.mockResolvedValue({ count: 2 });

      const result = await controller.listLogs(REQ, { page: 1, pageSize: 20 } as import('../presentation/dto/ListAuditLogs.query').ListAuditLogsQueryDto);

      expect(result.data).toEqual(mockRows);
      expect(result.total).toBe(2);
      expect(result.page).toBe(1);
      expect(result.page_size).toBe(20);
    });

    it('should calculate total_pages correctly', async () => {
      const { controller, auditService } = await buildModule();
      auditService.query.mockResolvedValue(Array(20).fill({ id: 'x' }));
      auditService.countFiltered.mockResolvedValue({ count: 45 });

      const result = await controller.listLogs(REQ, { page: 1, pageSize: 20 } as import('../presentation/dto/ListAuditLogs.query').ListAuditLogsQueryDto);

      expect(result.total_pages).toBe(3); // ceil(45/20)
    });

    it('should set has_next to true when more pages exist', async () => {
      const { controller, auditService } = await buildModule();
      auditService.query.mockResolvedValue(Array(20).fill({ id: 'x' }));
      auditService.countFiltered.mockResolvedValue({ count: 50 });

      const result = await controller.listLogs(REQ, { page: 1, pageSize: 20 } as import('../presentation/dto/ListAuditLogs.query').ListAuditLogsQueryDto);

      expect(result.has_next).toBe(true);
    });

    it('should set has_next to false on the last page', async () => {
      const { controller, auditService } = await buildModule();
      auditService.query.mockResolvedValue(Array(10).fill({ id: 'x' }));
      auditService.countFiltered.mockResolvedValue({ count: 30 });

      const result = await controller.listLogs(REQ, { page: 3, pageSize: 10 } as import('../presentation/dto/ListAuditLogs.query').ListAuditLogsQueryDto);

      expect(result.has_next).toBe(false);
    });

    it('should set has_previous to false on page 1', async () => {
      const { controller, auditService } = await buildModule();
      auditService.countFiltered.mockResolvedValue({ count: 5 });

      const result = await controller.listLogs(REQ, { page: 1, pageSize: 20 } as import('../presentation/dto/ListAuditLogs.query').ListAuditLogsQueryDto);

      expect(result.has_previous).toBe(false);
    });

    it('should set has_previous to true on page 2+', async () => {
      const { controller, auditService } = await buildModule();
      auditService.countFiltered.mockResolvedValue({ count: 50 });

      const result = await controller.listLogs(REQ, { page: 2, pageSize: 20 } as import('../presentation/dto/ListAuditLogs.query').ListAuditLogsQueryDto);

      expect(result.has_previous).toBe(true);
    });

    it('should forward filter params to auditService.query()', async () => {
      const { controller, auditService } = await buildModule();
      auditService.countFiltered.mockResolvedValue({ count: 1 });

      await controller.listLogs(REQ, {
        page: 1,
        pageSize: 10,
        userId: 'user-1',
        eventType: 'AUTH',
        result: 'SUCCESS',
        action: 'login',
        resource: 'auth',
      } as import('../presentation/dto/ListAuditLogs.query').ListAuditLogsQueryDto);

      const queryCall = auditService.query.mock.calls[0][0];
      expect(queryCall.userId).toBe('user-1');
      expect(queryCall.eventType).toBe('AUTH');
      expect(queryCall.result).toBe('SUCCESS');
      expect(queryCall.action).toBe('login');
    });

    it('should calculate correct offset from page and pageSize', async () => {
      const { controller, auditService } = await buildModule();
      auditService.countFiltered.mockResolvedValue({ count: 100 });

      await controller.listLogs(REQ, { page: 3, pageSize: 10 } as import('../presentation/dto/ListAuditLogs.query').ListAuditLogsQueryDto);

      const queryCall = auditService.query.mock.calls[0][0];
      expect(queryCall.offset).toBe(20); // (3-1)*10
    });
  });

  // ── getById() ─────────────────────────────────────────────────────────────────

  describe('getById()', () => {
    it('should return the audit log when found', async () => {
      const { controller, auditService } = await buildModule();
      const mockLog = { id: 'log-abc', action: 'login', result: 'SUCCESS' };
      auditService.getById.mockResolvedValue(mockLog);

      const result = await controller.getById('log-abc', REQ);

      expect(result).toEqual(mockLog);
    });

    it('should throw NotFoundException when audit log is not found', async () => {
      const { controller, auditService } = await buildModule();
      auditService.getById.mockResolvedValue(null);

      await expect(controller.getById('nonexistent-id', REQ)).rejects.toThrow(NotFoundException);
    });

    it('should include the id in the NotFoundException message', async () => {
      const { controller, auditService } = await buildModule();
      auditService.getById.mockResolvedValue(null);

      await expect(controller.getById('missing-id', REQ)).rejects.toThrow('missing-id');
    });

    it('should call auditService.getById with the provided id', async () => {
      const { controller, auditService } = await buildModule();
      auditService.getById.mockResolvedValue({ id: 'log-xyz' });

      await controller.getById('log-xyz', REQ);

      expect(auditService.getById).toHaveBeenCalledWith('log-xyz', 'org-1', false);
    });
  });

  // ── getCount() ────────────────────────────────────────────────────────────────

  describe('getCount()', () => {
    it('should return the count from auditService.countFiltered()', async () => {
      const { controller, auditService } = await buildModule();
      auditService.countFiltered.mockResolvedValue({ count: 42 });

      const result = await controller.getCount(REQ, {} as import('../presentation/dto/ListAuditLogs.query').ListAuditLogsQueryDto);

      expect(result).toEqual({ count: 42 });
    });

    it('should forward filter params to auditService.countFiltered()', async () => {
      const { controller, auditService } = await buildModule();
      auditService.countFiltered.mockResolvedValue({ count: 5 });

      await controller.getCount(REQ, {
        eventType: 'AUTH',
        result: 'DENIED',
      } as import('../presentation/dto/ListAuditLogs.query').ListAuditLogsQueryDto);

      const countCall = auditService.countFiltered.mock.calls[0][0];
      expect(countCall.eventType).toBe('AUTH');
      expect(countCall.result).toBe('DENIED');
    });
  });

  // ── getStatistics() ───────────────────────────────────────────────────────────

  describe('getStatistics()', () => {
    it('should return a statistics object with total, by_event_type, and by_result', async () => {
      const { controller, auditService } = await buildModule();
      auditService.getStatistics.mockResolvedValue([
        { event_type: 'AUTH', result: 'SUCCESS', count: '100' },
        { event_type: 'AUTH', result: 'FAILURE', count: '5' },
        { event_type: 'AUTHZ', result: 'DENIED', count: '3' },
      ]);

      const result = await controller.getStatistics(REQ, {} as import('../presentation/dto').GetAuditStatisticsQueryDto);

      expect(result.total).toBe(108);
      expect(result.by_event_type.AUTH).toBe(105);
      expect(result.by_event_type.AUTHZ).toBe(3);
      expect(result.by_result.SUCCESS).toBe(100);
      expect(result.by_result.FAILURE).toBe(5);
      expect(result.by_result.DENIED).toBe(3);
    });

    it('should return zero counts for event types not in raw stats', async () => {
      const { controller, auditService } = await buildModule();
      auditService.getStatistics.mockResolvedValue([
        { event_type: 'AUTH', result: 'SUCCESS', count: '10' },
      ]);

      const result = await controller.getStatistics(REQ, {} as import('../presentation/dto').GetAuditStatisticsQueryDto);

      expect(result.by_event_type.AUTHZ).toBe(0);
      expect(result.by_event_type.DATA).toBe(0);
      expect(result.by_event_type.SYSTEM).toBe(0);
    });

    it('should include a timestamp in the response', async () => {
      const { controller, auditService } = await buildModule();
      auditService.getStatistics.mockResolvedValue([]);

      const result = await controller.getStatistics(REQ, {} as import('../presentation/dto').GetAuditStatisticsQueryDto);

      expect(result.timestamp).toBeTruthy();
      expect(new Date(result.timestamp).getTime()).not.toBeNaN();
    });
  });

  // ── getGraph() ────────────────────────────────────────────────────────────────

  describe('getGraph()', () => {
    it('should call auditService.getGraphData with the correct type', async () => {
      const { controller, auditService } = await buildModule();
      auditService.getGraphData.mockResolvedValue({ series: [{ name: 'Registrations', data: [] }] });

      const fakeReq = { user: { organizationId: 'org-1' } };
      await controller.getGraph(fakeReq, 'registrations', String(Date.now() - 86400000), String(Date.now()));

      expect(auditService.getGraphData).toHaveBeenCalledWith(
        'registrations',
        expect.any(Number),
        expect.any(Number),
        'org-1',
        expect.objectContaining({ includeSystemRows: false }),
      );
    });

    it('should return the series from auditService.getGraphData', async () => {
      const { controller, auditService } = await buildModule();
      const mockSeries = { series: [{ name: 'Active Users', data: [[Date.now(), 5]] }] };
      auditService.getGraphData.mockResolvedValue(mockSeries);

      const result = await controller.getGraph(REQ, 'active_users', '0', '0');

      expect(result).toEqual(mockSeries);
    });
  });
});
