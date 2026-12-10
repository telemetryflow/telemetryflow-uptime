import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import {
  DetectedSource,
  K8sTrafficSourceEntity,
  RecommendedSource,
} from '../entities/K8sTrafficSource.entity';

export interface SourceReport {
  clusterId: string;
  active: string;
  detected: DetectedSource[];
  notDetected: string[];
  recommended?: RecommendedSource | null;
  clusterInfo?: Record<string, unknown> | null;
}

export interface UpsertResult {
  previousActive: string;
  currentActive: string;
  changed: boolean;
}

/** PostgreSQL persistence for the latest per-cluster traffic-source detection report. */
@Injectable()
export class TrafficSourceRepository {
  private readonly logger = new Logger(TrafficSourceRepository.name);

  constructor(
    @InjectRepository(K8sTrafficSourceEntity)
    private readonly repo: Repository<K8sTrafficSourceEntity>,
  ) {}

  async findByCluster(
    organizationId: string,
    clusterId: string,
  ): Promise<K8sTrafficSourceEntity | null> {
    return this.repo.findOne({ where: { organizationId, clusterId } });
  }

  /** Upsert the detection report; returns whether the active source changed. */
  async upsert(
    organizationId: string,
    tenantId: string | undefined,
    report: SourceReport,
  ): Promise<UpsertResult> {
    const existing = await this.repo.findOne({
      where: { organizationId, clusterId: report.clusterId },
    });
    const previousActive = existing?.active ?? '';

    if (existing) {
      existing.active = report.active;
      existing.detected = report.detected;
      existing.notDetected = report.notDetected;
      existing.recommended = report.recommended ?? null;
      existing.clusterInfo = report.clusterInfo ?? null;
      if (tenantId) existing.tenantId = tenantId;
      await this.repo.save(existing);
    } else {
      const entity = this.repo.create({
        organizationId,
        tenantId,
        clusterId: report.clusterId,
        active: report.active,
        detected: report.detected,
        notDetected: report.notDetected,
        recommended: report.recommended ?? null,
        clusterInfo: report.clusterInfo ?? null,
      });
      await this.repo.save(entity);
    }

    return {
      previousActive,
      currentActive: report.active,
      changed: previousActive !== report.active,
    };
  }
}
