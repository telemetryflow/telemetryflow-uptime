import { Injectable, Logger } from '@nestjs/common';
import { CacheRedisInstanceRepository } from '../../cache-redis/infrastructure/persistence/repositories/CacheRedisInstanceRepository';
import { CacheMemcacheInstanceRepository } from '../../cache-memcache/infrastructure/persistence/repositories/CacheMemcacheInstanceRepository';
import { CacheValkeyInstanceRepository } from '../../cache-valkey/infrastructure/persistence/repositories/CacheValkeyInstanceRepository';
import { CacheInventoryMapper } from '../infrastructure/cache-inventory.repository';
import type {
  CacheType,
  CacheInventoryInstanceDto,
  CacheInventoryListResponseDto,
  CacheInventoryStatsDto,
} from '../presentation/dto/CacheInventory.dto';

export interface CacheInventoryListFilters {
  types?: CacheType[];
  statuses?: string[];
  search?: string;
  page: number;
  pageSize: number;
}

/**
 * CacheInventoryService
 *
 * Application-layer use-case service that provides a unified inventory view
 * across all cache instance types (Redis, Memcache, Valkey). It injects the
 * three concrete instance repositories directly and merges their results,
 * tagging each instance with its canonical `type`.
 */
@Injectable()
export class CacheInventoryService {
  private readonly logger = new Logger(CacheInventoryService.name);

  constructor(
    private readonly redisRepo: CacheRedisInstanceRepository,
    private readonly memcacheRepo: CacheMemcacheInstanceRepository,
    private readonly valkeyRepo: CacheValkeyInstanceRepository,
    private readonly mapper: CacheInventoryMapper,
  ) {}

  // ---------------------------------------------------------------------------
  // List — merge all three repositories, apply filters & pagination
  // ---------------------------------------------------------------------------

  async listInstances(
    organizationId: string,
    filters: CacheInventoryListFilters,
  ): Promise<CacheInventoryListResponseDto> {
    const { types, statuses, search, page, pageSize } = filters;

    // Determine which repositories to query based on the type filter.
    const wantRedis = !types || types.includes('redis');
    const wantMemcache = !types || types.includes('memcache');
    const wantValkey = !types || types.includes('valkey');

    const fetches: Promise<{ data: CacheInventoryInstanceDto[]; type: CacheType }>[] = [];

    if (wantRedis) {
      fetches.push(
        this.redisRepo
          .findByOrgId(organizationId)
          .then((rows) => ({
            data: rows.map((r) => this.mapper.toInstanceDto(r as any, 'redis')),
            type: 'redis' as CacheType,
          }))
          .catch((err) => {
            this.logger.error(`Failed to fetch Redis instances: ${err?.message ?? err}`);
            return { data: [], type: 'redis' as CacheType };
          }),
      );
    }

    if (wantMemcache) {
      fetches.push(
        this.memcacheRepo
          .findByOrgId(organizationId)
          .then((rows) => ({
            data: rows.map((r) => this.mapper.toInstanceDto(r as any, 'memcache')),
            type: 'memcache' as CacheType,
          }))
          .catch((err) => {
            this.logger.error(`Failed to fetch Memcache instances: ${err?.message ?? err}`);
            return { data: [], type: 'memcache' as CacheType };
          }),
      );
    }

    if (wantValkey) {
      fetches.push(
        this.valkeyRepo
          .findByOrgId(organizationId)
          .then((rows) => ({
            data: rows.map((r) => this.mapper.toInstanceDto(r as any, 'valkey')),
            type: 'valkey' as CacheType,
          }))
          .catch((err) => {
            this.logger.error(`Failed to fetch Valkey instances: ${err?.message ?? err}`);
            return { data: [], type: 'valkey' as CacheType };
          }),
      );
    }

    const results = await Promise.all(fetches);
    let merged = results.flatMap((r) => r.data);

    // Status filter
    if (statuses && statuses.length > 0) {
      merged = merged.filter((i) => statuses.includes(i.status));
    }

    // Search filter (name or host)
    if (search) {
      const q = search.toLowerCase();
      merged = merged.filter(
        (i) =>
          i.name.toLowerCase().includes(q) ||
          i.host.toLowerCase().includes(q),
      );
    }

    // Sort newest first for stable ordering
    merged.sort(
      (a, b) =>
        (b.createdAt?.getTime?.() ?? 0) - (a.createdAt?.getTime?.() ?? 0),
    );

    const total = merged.length;
    const start = (page - 1) * pageSize;
    const instances = merged.slice(start, start + pageSize);

    return { instances, total, page, pageSize };
  }

  // ---------------------------------------------------------------------------
  // Detail — try each repository by ID until found
  // ---------------------------------------------------------------------------

  async getInstance(
    id: string,
    organizationId: string,
  ): Promise<CacheInventoryInstanceDto | null> {
    const redis = await this.redisRepo.findById(id, organizationId).catch((err) => {
      this.logger.error(`Redis findById failed: ${err?.message ?? err}`);
      return null;
    });
    if (redis) return this.mapper.toInstanceDto(redis as any, 'redis');

    const memcache = await this.memcacheRepo.findById(id, organizationId).catch((err) => {
      this.logger.error(`Memcache findById failed: ${err?.message ?? err}`);
      return null;
    });
    if (memcache) return this.mapper.toInstanceDto(memcache as any, 'memcache');

    const valkey = await this.valkeyRepo.findById(id, organizationId).catch((err) => {
      this.logger.error(`Valkey findById failed: ${err?.message ?? err}`);
      return null;
    });
    if (valkey) return this.mapper.toInstanceDto(valkey as any, 'valkey');

    return null;
  }

  // ---------------------------------------------------------------------------
  // Stats — aggregate counts across all types and statuses
  // ---------------------------------------------------------------------------

  async getStats(organizationId: string): Promise<CacheInventoryStatsDto> {
    const [redis, memcache, valkey] = await Promise.all([
      this.redisRepo.findByOrgId(organizationId).catch((err) => {
        this.logger.error(`Redis findByOrgId (stats) failed: ${err?.message ?? err}`);
        return [];
      }),
      this.memcacheRepo.findByOrgId(organizationId).catch((err) => {
        this.logger.error(`Memcache findByOrgId (stats) failed: ${err?.message ?? err}`);
        return [];
      }),
      this.valkeyRepo.findByOrgId(organizationId).catch((err) => {
        this.logger.error(`Valkey findByOrgId (stats) failed: ${err?.message ?? err}`);
        return [];
      }),
    ]);

    const all = [
      ...redis.map((r) => ({ type: 'redis' as CacheType, status: (r as any).status ?? 'unknown' })),
      ...memcache.map((r) => ({ type: 'memcache' as CacheType, status: (r as any).status ?? 'unknown' })),
      ...valkey.map((r) => ({ type: 'valkey' as CacheType, status: (r as any).status ?? 'unknown' })),
    ];

    const byType: Record<string, number> = { redis: 0, memcache: 0, valkey: 0 };
    const byStatus: Record<string, number> = {};

    let healthy = 0;
    let degraded = 0;
    let unreachable = 0;
    let unknown = 0;

    for (const inst of all) {
      byType[inst.type] = (byType[inst.type] ?? 0) + 1;
      byStatus[inst.status] = (byStatus[inst.status] ?? 0) + 1;
      switch (inst.status) {
        case 'healthy':
          healthy++;
          break;
        case 'degraded':
          degraded++;
          break;
        case 'unreachable':
          unreachable++;
          break;
        default:
          unknown++;
          break;
      }
    }

    return {
      total: all.length,
      byType,
      byStatus,
      healthy,
      degraded,
      unreachable,
      unknown,
    };
  }
}
