import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EventBus } from '@nestjs/cqrs';

import { ClickHouseService } from '@/shared/clickhouse/clickhouse.service';
import { OtTagEntity } from '../persistence/entities/OtTag.entity';
import { OtTagQualityBadEvent } from '../../domain/events';

/** One tag sample pushed by an agent protocol collector. */
export interface TagValueSampleInput {
  deviceId: string;
  tagId: string;
  tagName: string;
  value: number;
  quality?: string;
  unit?: string;
  /** ISO-8601; defaults to now if omitted. */
  timestamp?: string;
}

/**
 * Ingests OT tag samples into ClickHouse (db_ot_tag_values), refreshes the
 * ot_tags projection (last_value / last_quality / updated_at), validates each
 * value against the tag's configured min/max (out-of-range → quality 'bad'),
 * and emits OtTagQualityBadEvent when a tag transitions INTO bad quality. A
 * ClickHouse failure is logged, never thrown.
 */
@Injectable()
export class TagValueIngestionService {
  private readonly logger = new Logger(TagValueIngestionService.name);

  constructor(
    @InjectRepository(OtTagEntity)
    private readonly tagRepo: Repository<OtTagEntity>,
    private readonly clickHouseService: ClickHouseService,
    private readonly eventBus: EventBus,
  ) {}

  private toChTimestamp(iso?: string): string {
    if (iso) return iso.replace('T', ' ').replace('Z', '');
    return new Date().toISOString().replace('T', ' ').replace('Z', '');
  }

  async ingest(
    organizationId: string,
    workspaceId: string,
    samples: TagValueSampleInput[],
  ): Promise<{ ingested: number }> {
    if (!samples.length) return { ingested: 0 };

    // Load the referenced tags for this org to resolve min/max + prior quality.
    const tagIds = Array.from(new Set(samples.map((s) => s.tagId)));
    const tags = await this.tagRepo.find({
      where: tagIds.map((id) => ({ id, organizationId })),
    });
    const tagById = new Map(tags.map((t) => [t.id, t]));

    const rows: Record<string, any>[] = [];
    // Track the final quality per tag in this batch so we persist once.
    const finalState = new Map<
      string,
      { value: number; quality: string; unit?: string }
    >();

    for (const s of samples) {
      const tag = tagById.get(s.tagId);
      let quality = s.quality ?? 'good';
      let reason = '';

      // Range validation → bad quality if out of configured bounds.
      if (tag) {
        const min = tag.minValue !== null && tag.minValue !== undefined ? Number(tag.minValue) : undefined;
        const max = tag.maxValue !== null && tag.maxValue !== undefined ? Number(tag.maxValue) : undefined;
        if (min !== undefined && s.value < min) {
          quality = 'bad';
          reason = `value ${s.value} below min ${min}`;
        } else if (max !== undefined && s.value > max) {
          quality = 'bad';
          reason = `value ${s.value} above max ${max}`;
        }
      }
      if (quality === 'bad' && !reason) {
        reason = 'agent-reported bad quality';
      }

      const unit = s.unit ?? tag?.unit ?? '';

      rows.push({
        timestamp: this.toChTimestamp(s.timestamp),
        organization_id: organizationId,
        workspace_id: workspaceId ?? '',
        device_id: s.deviceId,
        tag_id: s.tagId,
        tag_name: s.tagName,
        value: s.value,
        quality,
        unit,
      });

      // Emit transition-to-bad event once per tag (prior good/uncertain → bad).
      const priorQuality = tag?.lastQuality ?? 'good';
      const alreadyBadInBatch = finalState.get(s.tagId)?.quality === 'bad';
      if (quality === 'bad' && priorQuality !== 'bad' && !alreadyBadInBatch) {
        this.eventBus.publish(
          new OtTagQualityBadEvent(
            organizationId,
            s.deviceId,
            s.tagId,
            s.tagName,
            s.value,
            reason,
          ),
        );
      }

      finalState.set(s.tagId, { value: s.value, quality, unit });
    }

    // ── ClickHouse insert ───────────────────────────────────────────────────────
    const db = this.clickHouseService.getDatabase();
    try {
      await this.clickHouseService.getClient().insert({
        table: `${db}.db_ot_tag_values`,
        values: rows,
        format: 'JSONEachRow',
        clickhouse_settings: { async_insert: 1, wait_for_async_insert: 1 },
      });
    } catch (err: any) {
      this.logger.error(`tag-value insert failed: ${err?.message}`);
      return { ingested: 0 };
    }

    // ── Refresh ot_tags projection (best-effort) ─────────────────────────────────
    for (const [tagId, state] of finalState.entries()) {
      if (!tagById.has(tagId)) continue;
      try {
        await this.tagRepo.update(
          { id: tagId, organizationId },
          {
            lastValue: state.value,
            lastQuality: state.quality,
            updatedAt: new Date(),
          },
        );
      } catch (err: any) {
        this.logger.error(`ot_tags projection update failed (${tagId}): ${err?.message}`);
      }
    }

    return { ingested: rows.length };
  }
}
