import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { OtAssetEntity } from '../persistence/entities/OtAsset.entity';

/** One discovered OT asset pushed by an agent discovery scan. */
export interface DiscoveredAssetInput {
  ipAddress: string;
  vendor?: string;
  model?: string;
  firmware?: string;
  protocol?: string;
  discoveredVia?: string;
}

/**
 * Upserts discovered OT assets into PostgreSQL (ot_assets) keyed by
 * (organization_id, ip_address). First discovery sets first_seen_at; every
 * discovery refreshes last_seen_at and any newly-observed attributes.
 */
@Injectable()
export class AssetIngestionService {
  private readonly logger = new Logger(AssetIngestionService.name);

  constructor(
    @InjectRepository(OtAssetEntity)
    private readonly assetRepo: Repository<OtAssetEntity>,
  ) {}

  async ingest(
    organizationId: string,
    discovered: DiscoveredAssetInput[],
  ): Promise<{ upserted: number }> {
    if (!discovered.length) return { upserted: 0 };

    let upserted = 0;
    const now = new Date();

    for (const d of discovered) {
      try {
        const existing = await this.assetRepo.findOne({
          where: { organizationId, ipAddress: d.ipAddress },
        });

        if (existing) {
          await this.assetRepo.update(
            { id: existing.id },
            {
              vendor: d.vendor ?? existing.vendor,
              model: d.model ?? existing.model,
              firmware: d.firmware ?? existing.firmware,
              protocol: d.protocol ?? existing.protocol,
              discoveredVia: d.discoveredVia ?? existing.discoveredVia,
              lastSeenAt: now,
            },
          );
        } else {
          const asset = this.assetRepo.create({
            organizationId,
            ipAddress: d.ipAddress,
            vendor: d.vendor,
            model: d.model,
            firmware: d.firmware,
            protocol: d.protocol,
            discoveredVia: d.discoveredVia,
            firstSeenAt: now,
            lastSeenAt: now,
          });
          await this.assetRepo.save(asset);
        }
        upserted += 1;
      } catch (err: any) {
        this.logger.error(`asset upsert failed (${d.ipAddress}): ${err?.message}`);
      }
    }

    return { upserted };
  }
}
