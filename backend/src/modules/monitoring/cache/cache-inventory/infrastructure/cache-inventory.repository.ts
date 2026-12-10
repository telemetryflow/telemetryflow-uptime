import { Injectable } from '@nestjs/common';
import type { CacheInventoryInstanceDto, CacheType } from '../presentation/dto/CacheInventory.dto';

/**
 * CacheInventoryMapper
 *
 * Infrastructure-layer mapper that converts CacheInstance aggregates from
 * any of the three cache modules (Redis, Memcache, Valkey) into a unified
 * {@link CacheInventoryInstanceDto}. Each module's aggregate is structurally
 * identical but a distinct class, so we accept a loose structural shape here
 * and normalise it into the inventory DTO.
 */
@Injectable()
export class CacheInventoryMapper {
  /**
   * Map a single CacheInstance aggregate to the inventory response DTO.
   *
   * @param instance - The domain aggregate (structurally: any of the 3 CacheInstance classes)
   * @param fallbackType - The canonical type to assign if the aggregate lacks one
   */
  toInstanceDto(
    instance: {
      id: { toString(): string } | string;
      name: string;
      type?: string;
      host: string;
      port: number;
      status?: string;
      lastSeenAt?: Date;
      metadata?: Record<string, unknown>;
      createdAt: Date;
      updatedAt: Date;
    },
    fallbackType: CacheType,
  ): CacheInventoryInstanceDto {
    const rawId =
      typeof instance.id === 'object' && instance.id !== null
        ? instance.id.toString()
        : String(instance.id);

    const type = (instance.type || fallbackType) as CacheType;

    return {
      id: rawId,
      name: instance.name,
      type,
      host: instance.host,
      port: instance.port,
      status: instance.status ?? 'unknown',
      lastSeenAt: instance.lastSeenAt,
      metadata: instance.metadata,
      createdAt: instance.createdAt,
      updatedAt: instance.updatedAt,
    };
  }
}
