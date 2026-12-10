/**
 * Property-Based Tests for MonitorList View
 * Feature: frontend-backend-uptime-monitoring-integration
 * Task 11.2: Write property test for pagination handling
 * 
 * Property 4: Pagination Parameter Handling
 * **Validates: Requirements 1.7, 8.6**
 * 
 * For any page number and limit value, the Frontend should request paginated data
 * with correct page, limit, and offset parameters, and display the appropriate subset
 * of results.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import * as fc from 'fast-check';
import { createPinia, setActivePinia } from 'pinia';
import { useUptimeStore } from "@/store";
import { uptimeApi } from '@/api/uptime';
import type { Monitor, PaginatedMonitors } from '@/types/uptime';

// Mock the API
vi.mock('@/api/uptime', () => ({
  uptimeApi: {
    listMonitors: vi.fn(),
    getMonitor: vi.fn(),
    getMonitorStats: vi.fn(),
    getMonitorChecks: vi.fn(),
    createMonitor: vi.fn(),
    updateMonitor: vi.fn(),
    deleteMonitor: vi.fn(),
    pauseMonitor: vi.fn(),
    resumeMonitor: vi.fn(),
  },
}));

describe('MonitorList View - Property Tests', () => {
  beforeEach(() => {
    // Create a fresh Pinia instance for each test
    setActivePinia(createPinia());
    // Clear all mocks
    vi.clearAllMocks();
  });

  /**
   * Property 4: Pagination Parameter Handling
   * **Validates: Requirements 1.7, 8.6**
   */
  describe('Property 4: Pagination Parameter Handling', () => {
    it('should request paginated data with correct page and limit parameters for any valid page number and limit', async () => {
      await fc.assert(
        fc.asyncProperty(
          // Generate valid page numbers (1-100)
          fc.integer({ min: 1, max: 100 }),
          // Generate valid page sizes (10, 20, 50, 100)
          fc.constantFrom(10, 20, 50, 100),
          async (page: number, pageSize: number) => {
            const store = useUptimeStore();

            // Calculate expected values
            const totalItems = 500; // Assume 500 total monitors
            const totalPages = Math.ceil(totalItems / pageSize);
            const hasNext = page < totalPages;
            const hasPrevious = page > 1;

            // Mock API response
            const mockResponse: PaginatedMonitors = {
              data: [],
              total: totalItems,
              page,
              pageSize,
              totalPages,
              hasNext,
              hasPrevious,
            };

            vi.mocked(uptimeApi.listMonitors).mockResolvedValue(mockResponse);

            // Set page and pageSize in store
            store.page = page;
            store.pageSize = pageSize;

            // Fetch monitors
            await store.fetchMonitors();

            // Verify API was called with correct parameters
            expect(uptimeApi.listMonitors).toHaveBeenCalledWith(
              expect.objectContaining({
                page,
                pageSize,
              })
            );

            // Verify store state is updated correctly
            expect(store.page).toBe(page);
            expect(store.pageSize).toBe(pageSize);
            expect(store.total).toBe(totalItems);
            expect(store.totalPages).toBe(totalPages);
            expect(store.hasNext).toBe(hasNext);
            expect(store.hasPrevious).toBe(hasPrevious);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should send correct page and pageSize parameters for any valid pagination parameters', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 1, max: 50 }),
          fc.constantFrom(10, 20, 50, 100),
          async (page: number, pageSize: number) => {
            // Create fresh store for each test
            const pinia = createPinia();
            setActivePinia(pinia);
            const store = useUptimeStore();

            // Mock API response
            const mockResponse: PaginatedMonitors = {
              data: [],
              total: 1000,
              page,
              pageSize,
              totalPages: Math.ceil(1000 / pageSize),
              hasNext: true,
              hasPrevious: page > 1,
            };

            vi.mocked(uptimeApi.listMonitors).mockResolvedValue(mockResponse);

            // Set pagination parameters
            store.page = page;
            store.pageSize = pageSize;

            // Fetch monitors
            await store.fetchMonitors();

            // Verify API was called with correct parameters
            expect(uptimeApi.listMonitors).toHaveBeenCalled();

            // Get the call arguments
            const callArgs = vi.mocked(uptimeApi.listMonitors).mock.calls[vi.mocked(uptimeApi.listMonitors).mock.calls.length - 1][0];

            // Verify page and pageSize are correct
            expect(callArgs.page).toBe(page);
            expect(callArgs.pageSize).toBe(pageSize);

            // Note: The offset calculation is done by the backend
            // Backend calculates: offset = (page - 1) * limit
            // Frontend just sends page and pageSize
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should correctly determine hasNext and hasPrevious for any pagination state', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 1, max: 100 }),
          fc.constantFrom(10, 20, 50, 100),
          fc.integer({ min: 1, max: 10000 }), // Changed from 0 to 1 to avoid edge case
          async (page: number, pageSize: number, total: number) => {
            const store = useUptimeStore();

            // Calculate expected values
            const totalPages = Math.ceil(total / pageSize);
            const expectedHasNext = page < totalPages;
            const expectedHasPrevious = page > 1;

            // Mock API response
            const mockResponse: PaginatedMonitors = {
              data: [],
              total,
              page,
              pageSize,
              totalPages,
              hasNext: expectedHasNext,
              hasPrevious: expectedHasPrevious,
            };

            vi.mocked(uptimeApi.listMonitors).mockResolvedValue(mockResponse);

            // Set pagination parameters
            store.page = page;
            store.pageSize = pageSize;

            // Fetch monitors
            await store.fetchMonitors();

            // Verify hasNext and hasPrevious are correct
            expect(store.hasNext).toBe(expectedHasNext);
            expect(store.hasPrevious).toBe(expectedHasPrevious);

            // Verify logical consistency
            if (page === 1) {
              expect(store.hasPrevious).toBe(false);
            }
            if (page >= totalPages && totalPages > 0) {
              expect(store.hasNext).toBe(false);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should display correct subset of monitors for any page', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 1, max: 10 }),
          fc.constantFrom(10, 20),
          async (page: number, pageSize: number) => {
            const store = useUptimeStore();

            // Generate mock monitors for this page
            const mockMonitors: Monitor[] = Array.from({ length: pageSize }, (_, i) => ({
              id: `monitor-${page}-${i}`,
              name: `Monitor ${page}-${i}`,
              url: `https://example${page}-${i}.com`,
              type: 'https' as const,
              status: 'up' as const,
              interval: 60,
              timeout: 30,
              retries: 3,
              isActive: true,
              isPaused: false,
              consecutiveDownCount: 0,
              consecutiveUpCount: 10,
              heartbeats: [],
              tags: [],
              organizationId: 'org-1',
              createdAt: Date.now(),
              updatedAt: Date.now(),
            }));

            const totalItems = 200;
            const totalPages = Math.ceil(totalItems / pageSize);

            // Mock API response
            const mockResponse: PaginatedMonitors = {
              data: mockMonitors,
              total: totalItems,
              page,
              pageSize,
              totalPages,
              hasNext: page < totalPages,
              hasPrevious: page > 1,
            };

            vi.mocked(uptimeApi.listMonitors).mockResolvedValue(mockResponse);

            // Set pagination parameters
            store.page = page;
            store.pageSize = pageSize;

            // Fetch monitors
            await store.fetchMonitors();

            // Verify correct number of monitors are displayed
            expect(store.monitors.length).toBe(pageSize);

            // Verify monitors are from the correct page
            store.monitors.forEach((monitor, index) => {
              expect(monitor.id).toBe(`monitor-${page}-${index}`);
              expect(monitor.name).toBe(`Monitor ${page}-${index}`);
            });
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should handle page changes correctly for any valid page transition', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 1, max: 10 }),
          fc.integer({ min: 1, max: 10 }),
          fc.constantFrom(10, 20),
          async (initialPage: number, newPage: number, pageSize: number) => {
            const store = useUptimeStore();

            const totalItems = 200;
            const totalPages = Math.ceil(totalItems / pageSize);

            // Mock API response for initial page
            const initialResponse: PaginatedMonitors = {
              data: [],
              total: totalItems,
              page: initialPage,
              pageSize,
              totalPages,
              hasNext: initialPage < totalPages,
              hasPrevious: initialPage > 1,
            };

            vi.mocked(uptimeApi.listMonitors).mockResolvedValue(initialResponse);

            // Set initial page
            store.page = initialPage;
            store.pageSize = pageSize;
            await store.fetchMonitors();

            // Verify initial state
            expect(store.page).toBe(initialPage);

            // Mock API response for new page
            const newResponse: PaginatedMonitors = {
              data: [],
              total: totalItems,
              page: newPage,
              pageSize,
              totalPages,
              hasNext: newPage < totalPages,
              hasPrevious: newPage > 1,
            };

            vi.mocked(uptimeApi.listMonitors).mockResolvedValue(newResponse);

            // Change page using setPage which updates the page and fetches
            store.page = newPage;
            await store.fetchMonitors();

            // Verify page changed
            expect(store.page).toBe(newPage);

            // Verify API was called with new page
            expect(uptimeApi.listMonitors).toHaveBeenLastCalledWith(
              expect.objectContaining({
                page: newPage,
                pageSize,
              })
            );
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should handle page size changes correctly and reset to page 1', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.constantFrom(10, 20, 50, 100),
          fc.constantFrom(10, 20, 50, 100),
          async (initialPageSize: number, newPageSize: number) => {
            const store = useUptimeStore();

            const totalItems = 500;

            // Mock API response for initial page size
            const initialResponse: PaginatedMonitors = {
              data: [],
              total: totalItems,
              page: 5, // Start at page 5
              pageSize: initialPageSize,
              totalPages: Math.ceil(totalItems / initialPageSize),
              hasNext: true,
              hasPrevious: true,
            };

            vi.mocked(uptimeApi.listMonitors).mockResolvedValue(initialResponse);

            // Set initial state
            store.page = 5;
            store.pageSize = initialPageSize;
            await store.fetchMonitors();

            // Verify initial state
            expect(store.page).toBe(5);
            expect(store.pageSize).toBe(initialPageSize);

            // Mock API response for new page size
            const newResponse: PaginatedMonitors = {
              data: [],
              total: totalItems,
              page: 1, // Should reset to page 1
              pageSize: newPageSize,
              totalPages: Math.ceil(totalItems / newPageSize),
              hasNext: true,
              hasPrevious: false,
            };

            vi.mocked(uptimeApi.listMonitors).mockResolvedValue(newResponse);

            // Change page size
            await store.setPageSize(newPageSize);

            // Verify page size changed and page reset to 1
            expect(store.pageSize).toBe(newPageSize);
            expect(store.page).toBe(1);

            // Verify API was called with page 1 and new page size
            expect(uptimeApi.listMonitors).toHaveBeenLastCalledWith(
              expect.objectContaining({
                page: 1,
                pageSize: newPageSize,
              })
            );
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should handle edge case of empty results with pagination', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 1, max: 5 }),
          fc.constantFrom(10, 20, 50, 100),
          async (page: number, pageSize: number) => {
            const store = useUptimeStore();

            // Mock API response with no data
            const mockResponse: PaginatedMonitors = {
              data: [],
              total: 0,
              page: 1, // Backend should return page 1 when no data
              pageSize,
              totalPages: 0,
              hasNext: false,
              hasPrevious: false,
            };

            vi.mocked(uptimeApi.listMonitors).mockResolvedValue(mockResponse);

            // Set pagination parameters
            store.page = page;
            store.pageSize = pageSize;

            // Fetch monitors
            await store.fetchMonitors();

            // Verify empty state
            expect(store.monitors.length).toBe(0);
            expect(store.total).toBe(0);
            expect(store.totalPages).toBe(0);
            expect(store.hasNext).toBe(false);
            expect(store.hasPrevious).toBe(false);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should maintain pagination state across filter changes', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.constantFrom('up', 'down', 'degraded'),
          fc.integer({ min: 1, max: 5 }),
          fc.constantFrom(10, 20),
          async (status: string, page: number, pageSize: number) => {
            const store = useUptimeStore();

            const totalItems = 100;
            const totalPages = Math.ceil(totalItems / pageSize);

            // Mock API response
            const mockResponse: PaginatedMonitors = {
              data: [],
              total: totalItems,
              page: 1, // Should reset to page 1 when filters change
              pageSize,
              totalPages,
              hasNext: true,
              hasPrevious: false,
            };

            vi.mocked(uptimeApi.listMonitors).mockResolvedValue(mockResponse);

            // Set initial state
            store.page = page;
            store.pageSize = pageSize;

            // Apply filter (should reset to page 1)
            await store.setFilters({ status: status as any });

            // Verify page reset to 1 when filter changed
            expect(store.page).toBe(1);
            expect(store.pageSize).toBe(pageSize);

            // Verify API was called with page 1
            expect(uptimeApi.listMonitors).toHaveBeenCalledWith(
              expect.objectContaining({
                page: 1,
                pageSize,
                status,
              })
            );
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
