import { randomUUID } from 'crypto';
import { Injectable, Logger } from '@nestjs/common';
import { EventBus } from '@nestjs/cqrs';

import { TopologyBuilder } from '../../domain/services/TopologyBuilder';
import { KubernetesTopologyChangedEvent } from '../../domain/events';
import { SnapshotPayload, ViewMode } from '../../domain/model/TopologyTypes';
import {
  SnapshotHeader,
  TopologyRepository,
} from '../persistence/repositories/TopologyRepository';

/**
 * Agent-facing ingestion: runs the TopologyBuilder (which internally runs the
 * NetworkPolicyEvaluator when policy-effect is requested), persists the
 * snapshot + nodes + edges to ClickHouse, and publishes a
 * KubernetesTopologyChangedEvent. A persistence failure is logged, never thrown.
 */
@Injectable()
export class TopologySnapshotIngestionService {
  private readonly logger = new Logger(TopologySnapshotIngestionService.name);

  constructor(
    private readonly repository: TopologyRepository,
    private readonly eventBus: EventBus,
  ) {}

  async ingest(
    organizationId: string,
    payload: SnapshotPayload,
    tenantId = '',
  ): Promise<{ snapshotId: string; nodeCount: number; edgeCount: number }> {
    const viewMode: ViewMode = payload.viewMode ?? 'resources';
    const builder = new TopologyBuilder(payload.resources ?? [], {
      clusterId: payload.clusterId,
      viewMode,
      showPolicyEffect: true,
    });
    const topology = builder.build();

    const snapshotId = randomUUID();
    const header: SnapshotHeader = {
      snapshotId,
      clusterId: payload.clusterId,
      organizationId,
      tenantId,
      builtAt: new Date().toISOString(),
      viewMode,
      nodeCount: topology.nodes.length,
      edgeCount: topology.edges.length,
      summaryMode: topology.summaryMode,
    };

    const persisted = await this.repository.persist(header, topology);
    if (persisted) {
      this.eventBus.publish(
        new KubernetesTopologyChangedEvent(
          organizationId,
          payload.clusterId,
          snapshotId,
          topology.nodes.length,
          topology.edges.length,
          viewMode,
          tenantId,
        ),
      );
    } else {
      this.logger.warn(
        `topology snapshot for cluster ${payload.clusterId} not persisted`,
      );
    }

    return {
      snapshotId,
      nodeCount: topology.nodes.length,
      edgeCount: topology.edges.length,
    };
  }
}
