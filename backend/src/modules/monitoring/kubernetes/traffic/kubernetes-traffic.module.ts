import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { TypeOrmModule } from '@nestjs/typeorm';

import { K8sTrafficSourceEntity } from './infrastructure/persistence/entities/K8sTrafficSource.entity';
import { TrafficFlowRepository } from './infrastructure/persistence/repositories/TrafficFlowRepository';
import { TrafficSourceRepository } from './infrastructure/persistence/repositories/TrafficSourceRepository';
import { TrafficIngestionService } from './infrastructure/services/TrafficIngestionService';
import { TrafficQueryService } from './application/services/TrafficQueryService';
import { KubernetesTrafficController } from './presentation/controllers/KubernetesTraffic.controller';

/**
 * Kubernetes Traffic Analysis Revamp — Wave 1 (additive sub-module).
 *
 * ClickHouse flow persistence (raw + per-minute/hour rollups + DNS + drops) +
 * agent ingestion + source-detection reporting (PostgreSQL) + read APIs.
 * Registered alongside the existing KubernetesModule without modifying it.
 */
@Module({
  imports: [CqrsModule, TypeOrmModule.forFeature([K8sTrafficSourceEntity])],
  controllers: [KubernetesTrafficController],
  providers: [
    TrafficFlowRepository,
    TrafficSourceRepository,
    TrafficIngestionService,
    TrafficQueryService,
  ],
  exports: [
    TrafficFlowRepository,
    TrafficSourceRepository,
    TrafficQueryService,
    TrafficIngestionService,
  ],
})
export class KubernetesTrafficModule {}
