import { Test, TestingModule } from '@nestjs/testing';
import { QueryAnalyticsController } from '../db-query-analytics/presentation/controllers/QueryAnalytics.controller';
import { QueryAnalyticsService } from '../db-query-analytics/application/services/QueryAnalytics.service';
import { JwtAuthGuard } from '@/modules/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/modules/auth/guards/permissions.guard';

describe('QueryAnalyticsController', () => {
  let controller: QueryAnalyticsController;
  let qanService: {
    listQueries: jest.Mock;
    getQueryDetail: jest.Mock;
    getFilterOptions: jest.Mock;
  };

  const mockRequest = {
    user: { organizationId: 'a0000000-0000-0000-0000-000000000001' },
    headers: {},
  };

  const mockRequestNoUser = {
    user: undefined,
    headers: { 'x-organization-id': 'org-from-header' },
  };

  beforeEach(async () => {
    qanService = {
      listQueries: jest.fn(),
      getQueryDetail: jest.fn(),
      getFilterOptions: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [QueryAnalyticsController],
      providers: [
        { provide: QueryAnalyticsService, useValue: qanService },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(PermissionsGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<QueryAnalyticsController>(QueryAnalyticsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('GET /', () => {
    it('should call listQueries with organizationId and dto', async () => {
      const expectedResult = { queries: [], total: 0, page: 1, pageSize: 50 };
      qanService.listQueries.mockResolvedValue(expectedResult);

      const dto = { engine: 'mysql', page: 2, pageSize: 10 };

      const result = await controller.listQueries(dto as any, mockRequest as any);

      expect(qanService.listQueries).toHaveBeenCalledWith({
        organizationId: 'a0000000-0000-0000-0000-000000000001',
        engine: 'mysql',
        page: 2,
        pageSize: 10,
      });
      expect(result).toEqual(expectedResult);
    });

    it('should use x-organization-id header when user is absent', async () => {
      qanService.listQueries.mockResolvedValue({ queries: [], total: 0, page: 1, pageSize: 50 });

      await controller.listQueries({} as any, mockRequestNoUser as any);

      expect(qanService.listQueries).toHaveBeenCalledWith(
        expect.objectContaining({ organizationId: 'org-from-header' }),
      );
    });

    it('should pass all dto fields to listQueries', async () => {
      qanService.listQueries.mockResolvedValue({ queries: [], total: 0, page: 1, pageSize: 50 });

      const dto = {
        engine: 'postgresql',
        instanceId: 'inst-001',
        schema: 'public',
        user: 'admin',
        host: 'db.example.com',
        queryKind: 'SELECT',
        minDurationMs: 100,
        sort: 'total_time',
        order: 'DESC' as const,
        page: 1,
        pageSize: 25,
        from: '2026-01-01T00:00:00Z',
        to: '2026-01-31T23:59:59Z',
      };

      await controller.listQueries(dto as any, mockRequest as any);

      expect(qanService.listQueries).toHaveBeenCalledWith({
        organizationId: 'a0000000-0000-0000-0000-000000000001',
        ...dto,
      });
    });
  });

  describe('GET /filters', () => {
    it('should call getFilterOptions with correct arguments', async () => {
      const filters = [{ name: 'Schema', values: [] }];
      qanService.getFilterOptions.mockResolvedValue(filters);

      const dto = {
        engine: 'mysql',
        instanceId: 'inst-001',
        from: '2026-01-01T00:00:00Z',
        to: '2026-01-31T23:59:59Z',
      };

      const result = await controller.getFilters(dto as any, mockRequest as any);

      expect(qanService.getFilterOptions).toHaveBeenCalledWith(
        'a0000000-0000-0000-0000-000000000001',
        'mysql',
        'inst-001',
        '2026-01-01T00:00:00Z',
        '2026-01-31T23:59:59Z',
      );
      expect(result).toEqual(filters);
    });

    it('should pass undefined for missing optional dto fields', async () => {
      qanService.getFilterOptions.mockResolvedValue([]);

      await controller.getFilters({} as any, mockRequest as any);

      expect(qanService.getFilterOptions).toHaveBeenCalledWith(
        'a0000000-0000-0000-0000-000000000001',
        undefined,
        undefined,
        undefined,
        undefined,
      );
    });

    it('should use x-organization-id header when user is absent', async () => {
      qanService.getFilterOptions.mockResolvedValue([]);

      await controller.getFilters({} as any, mockRequestNoUser as any);

      expect(qanService.getFilterOptions).toHaveBeenCalledWith(
        'org-from-header',
        undefined,
        undefined,
        undefined,
        undefined,
      );
    });
  });

  describe('GET /:queryId', () => {
    it('should call getQueryDetail with defaults for missing fields', async () => {
      const detail = { query: {}, examples: [], tables: [], timeDistribution: [] };
      qanService.getQueryDetail.mockResolvedValue(detail);

      const dto = {};

      const result = await controller.getQueryDetail(
        'query-001',
        dto as any,
        mockRequest as any,
      );

      expect(qanService.getQueryDetail).toHaveBeenCalledWith(
        'a0000000-0000-0000-0000-000000000001',
        '',
        'mysql',
        'query-001',
        expect.any(String),
        expect.any(String),
      );
      expect(result).toEqual(detail);
    });

    it('should pass provided engine, instanceId, from, and to', async () => {
      qanService.getQueryDetail.mockResolvedValue({});

      const dto = {
        engine: 'clickhouse',
        instanceId: 'inst-42',
        from: '2026-06-01T00:00:00Z',
        to: '2026-06-10T00:00:00Z',
      };

      await controller.getQueryDetail(
        'query-999',
        dto as any,
        mockRequest as any,
      );

      expect(qanService.getQueryDetail).toHaveBeenCalledWith(
        'a0000000-0000-0000-0000-000000000001',
        'inst-42',
        'clickhouse',
        'query-999',
        '2026-06-01T00:00:00Z',
        '2026-06-10T00:00:00Z',
      );
    });

    it('should default engine to mysql when not provided', async () => {
      qanService.getQueryDetail.mockResolvedValue(null);

      await controller.getQueryDetail('q1', {} as any, mockRequest as any);

      expect(qanService.getQueryDetail).toHaveBeenCalledWith(
        expect.any(String),
        expect.any(String),
        'mysql',
        'q1',
        expect.any(String),
        expect.any(String),
      );
    });

    it('should default instanceId to empty string', async () => {
      qanService.getQueryDetail.mockResolvedValue(null);

      await controller.getQueryDetail('q1', {} as any, mockRequest as any);

      expect(qanService.getQueryDetail).toHaveBeenCalledWith(
        expect.any(String),
        '',
        expect.any(String),
        'q1',
        expect.any(String),
        expect.any(String),
      );
    });

    it('should use x-organization-id header when user is absent', async () => {
      qanService.getQueryDetail.mockResolvedValue(null);

      await controller.getQueryDetail('q1', {} as any, mockRequestNoUser as any);

      expect(qanService.getQueryDetail).toHaveBeenCalledWith(
        'org-from-header',
        expect.any(String),
        expect.any(String),
        'q1',
        expect.any(String),
        expect.any(String),
      );
    });
  });

  describe('SSE /stream', () => {
    it('should return an Observable', (done) => {
      qanService.listQueries.mockResolvedValue({ queries: [], total: 0, page: 1, pageSize: 50 });

      const observable = controller.streamQueries({} as any, mockRequest as any);

      expect(observable).toBeDefined();
      expect(typeof observable.subscribe).toBe('function');
      done();
    });

    it('should produce MessageEvent on subscription', (done) => {
      const mockData = { queries: [{ queryId: 'q1' }], total: 1, page: 1, pageSize: 50 };
      qanService.listQueries.mockResolvedValue(mockData);

      const observable = controller.streamQueries(
        { engine: 'mysql' } as any,
        mockRequest as any,
      );

      const subscription = observable.subscribe({
        next: (event) => {
          expect(event).toHaveProperty('data');
          expect(typeof event.data).toBe('string');
          const parsed = JSON.parse(event.data as string);
          expect(parsed).toEqual(mockData);
          subscription.unsubscribe();
          done();
        },
        error: done.fail,
      });
    }, 10000);

    it('should pass organizationId from request to listQueries in stream', (done) => {
      qanService.listQueries.mockResolvedValue({ queries: [], total: 0, page: 1, pageSize: 50 });

      const dto = { engine: 'postgresql' };
      const observable = controller.streamQueries(dto as any, mockRequest as any);

      const subscription = observable.subscribe({
        next: () => {
          expect(qanService.listQueries).toHaveBeenCalledWith(
            expect.objectContaining({
              organizationId: 'a0000000-0000-0000-0000-000000000001',
              engine: 'postgresql',
            }),
          );
          subscription.unsubscribe();
          done();
        },
        error: done.fail,
      });
    }, 10000);

    it('should use x-organization-id header for stream when user is absent', (done) => {
      qanService.listQueries.mockResolvedValue({ queries: [], total: 0, page: 1, pageSize: 50 });

      const observable = controller.streamQueries({} as any, mockRequestNoUser as any);

      const subscription = observable.subscribe({
        next: () => {
          expect(qanService.listQueries).toHaveBeenCalledWith(
            expect.objectContaining({ organizationId: 'org-from-header' }),
          );
          subscription.unsubscribe();
          done();
        },
        error: done.fail,
      });
    }, 10000);
  });

  describe('endpoint completeness', () => {
    it('should have all 4 endpoint methods defined', () => {
      const methods = [
        'listQueries',
        'getFilters',
        'getQueryDetail',
        'streamQueries',
      ];

      for (const method of methods) {
        expect(typeof (controller as any)[method]).toBe('function');
      }
      expect(methods).toHaveLength(4);
    });
  });
});
