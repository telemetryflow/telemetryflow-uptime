import { Module } from '@nestjs/common';
import { CacheRedisModule } from '../cache-redis/cache-redis.module';
import { CacheMemcacheModule } from '../cache-memcache/cache-memcache.module';
import { CacheValkeyModule } from '../cache-valkey/cache-valkey.module';
import { CacheInventoryController } from './presentation/controllers/CacheInventory.controller';
import { CacheInventoryService } from './application/cache-inventory.service';
import { CacheInventoryMapper } from './infrastructure/cache-inventory.repository';

@Module({
  imports: [CacheRedisModule, CacheMemcacheModule, CacheValkeyModule],
  controllers: [CacheInventoryController],
  providers: [CacheInventoryService, CacheInventoryMapper],
  exports: [CacheInventoryService],
})
export class CacheInventoryModule {}
