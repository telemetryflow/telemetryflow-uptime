import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';

import { TopologyRepository } from './infrastructure/persistence/repositories/TopologyRepository';
import { TopologySnapshotIngestionService } from './infrastructure/services/TopologySnapshotIngestionService';
import { TopologyQueryService } from './application/services/TopologyQueryService';
import { KubernetesTopologyController } from './presentation/controllers/KubernetesTopology.controller';
import { KubernetesRelationshipsController } from './presentation/controllers/KubernetesRelationships.controller';

/**
 * Kubernetes Topology Revamp — Wave 1 (additive sub-module).
 *
 * Graph builder + policy evaluator (pure domain services) + bi-temporal
 * ClickHouse persistence + agent ingestion + read APIs. Registered alongside
 * the existing KubernetesModule without modifying it.
 */
@Module({
  imports: [CqrsModule],
  controllers: [KubernetesTopologyController, KubernetesRelationshipsController],
  providers: [
    TopologyRepository,
    TopologySnapshotIngestionService,
    TopologyQueryService,
  ],
  exports: [
    TopologyRepository,
    TopologyQueryService,
    TopologySnapshotIngestionService,
  ],
})
export class KubernetesTopologyModule {}
