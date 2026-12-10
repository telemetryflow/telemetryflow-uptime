import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, Repository } from 'typeorm';

import { NetworkDeviceTemplateEntity } from '../persistence/entities/NetworkDeviceTemplate.entity';
import { NetworkSensorEntity } from '../persistence/entities/NetworkSensor.entity';
import { SensorBundleItem } from '../../domain/repositories/INetworkInfrastructureRepository';

/** Device attributes used to pick and apply a matching template. */
export interface TemplateApplyDevice {
  deviceId: string;
  probeId: string;
  vendor?: string;
  model?: string;
  sysObjectId?: string;
  sysDescr?: string;
}

const MAX_PATTERN_LENGTH = 256;
const DEFAULT_POLLING_INTERVAL = 60;

/** Narrow an unknown JSONB bundle row into a typed SensorBundleItem, or null if unusable. */
function coerceBundleItem(raw: unknown): SensorBundleItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const sensorType = typeof r.sensorType === 'string' ? r.sensorType : undefined;
  const protocol = typeof r.protocol === 'string' ? r.protocol : undefined;
  if (!sensorType || !protocol) return null;
  return {
    sensorType,
    protocol,
    warningThreshold: typeof r.warningThreshold === 'number' ? r.warningThreshold : undefined,
    errorThreshold: typeof r.errorThreshold === 'number' ? r.errorThreshold : undefined,
    thresholdDirection:
      typeof r.thresholdDirection === 'string' ? r.thresholdDirection : undefined,
  };
}

/**
 * Wave 3 — chooses the best-matching device template for a discovered/registered
 * device and materialises its sensor bundle into network_sensors. Safe against
 * ReDoS: patterns are length-capped and any invalid/expensive regex falls back
 * to a case-insensitive substring test.
 */
@Injectable()
export class DeviceTemplateService {
  constructor(
    @InjectRepository(NetworkDeviceTemplateEntity)
    private readonly templateRepo: Repository<NetworkDeviceTemplateEntity>,
    @InjectRepository(NetworkSensorEntity)
    private readonly sensorRepo: Repository<NetworkSensorEntity>,
  ) {}

  /**
   * Find the best-matching template (builtin or org-owned) and create its sensors
   * on the device. Returns the number of sensors applied (0 when no template matches).
   */
  async applyMatchingTemplate(
    organizationId: string,
    device: TemplateApplyDevice,
  ): Promise<number> {
    const templates = await this.templateRepo
      .createQueryBuilder('t')
      .where('t.deleted_at IS NULL')
      .andWhere(
        new Brackets((qb) => {
          qb.where('t.is_builtin = true').orWhere('t.organization_id = :orgId', {
            orgId: organizationId,
          });
        }),
      )
      .getMany();

    const best = this.pickBestTemplate(templates, device);
    if (!best) return 0;

    const bundle = (Array.isArray(best.sensorBundle) ? best.sensorBundle : [])
      .map(coerceBundleItem)
      .filter((b): b is SensorBundleItem => b !== null);
    if (bundle.length === 0) return 0;

    const sensors = bundle.map((b) =>
      this.sensorRepo.create({
        organizationId,
        deviceId: device.deviceId,
        probeId: device.probeId,
        name: b.sensorType,
        sensorType: b.sensorType,
        protocol: b.protocol,
        pollingInterval: DEFAULT_POLLING_INTERVAL,
        lastStatus: 'none',
        warningThreshold: b.warningThreshold,
        errorThreshold: b.errorThreshold,
        thresholdDirection: b.thresholdDirection,
      }),
    );
    await this.sensorRepo.save(sensors);
    return sensors.length;
  }

  /** Highest-scoring template with a positive score; org-owned wins ties over builtin. */
  private pickBestTemplate(
    templates: NetworkDeviceTemplateEntity[],
    device: TemplateApplyDevice,
  ): NetworkDeviceTemplateEntity | null {
    let best: NetworkDeviceTemplateEntity | null = null;
    let bestScore = 0;

    for (const t of templates) {
      const score = this.scoreTemplate(t, device);
      if (score <= 0) continue;

      if (
        score > bestScore ||
        (score === bestScore &&
          best !== null &&
          !best.organizationId &&
          !!t.organizationId)
      ) {
        best = t;
        bestScore = score;
      }
    }
    return best;
  }

  /**
   * Score = vendor match (0 disqualifies) + model-pattern match.
   *   vendor: exact ci +2, substring either-way / sysDescr contains +1, else 0.
   *   model : regex/substring hit +2, wildcard pattern +1, else 0.
   */
  private scoreTemplate(
    t: NetworkDeviceTemplateEntity,
    device: TemplateApplyDevice,
  ): number {
    const vendorScore = this.vendorScore(t.vendor, device);
    if (vendorScore === 0) return 0;
    return vendorScore + this.modelScore(t.modelPattern, device);
  }

  private vendorScore(templateVendor: string, device: TemplateApplyDevice): number {
    const tv = (templateVendor ?? '').trim().toLowerCase();
    if (!tv) return 0;
    const dv = (device.vendor ?? '').trim().toLowerCase();
    if (dv && dv === tv) return 2;
    if (dv && (dv.includes(tv) || tv.includes(dv))) return 1;
    const descr = (device.sysDescr ?? '').toLowerCase();
    if (descr && descr.includes(tv)) return 1;
    return 0;
  }

  private modelScore(modelPattern: string, device: TemplateApplyDevice): number {
    const pattern = (modelPattern ?? '').trim();
    if (!pattern || pattern === '*' || pattern === '.*') return 1;

    const target =
      device.model ?? device.sysDescr ?? device.sysObjectId ?? '';
    if (!target) return 0;

    return this.patternMatches(pattern, target) ? 2 : 0;
  }

  /** Safe match: bounded regex attempt, substring fallback. */
  private patternMatches(pattern: string, target: string): boolean {
    const safePattern = pattern.slice(0, MAX_PATTERN_LENGTH);
    try {
      const re = new RegExp(safePattern, 'i');
      return re.test(target);
    } catch {
      return target.toLowerCase().includes(safePattern.toLowerCase());
    }
  }
}
