/**
 * DataMaskingService
 *
 * Core runtime service responsible for loading active PII masking policies
 * for an organization and applying them to log records before ClickHouse insertion.
 *
 * Policies are cached in the dual-layer cache (L1 in-memory 60s, L2 Redis 1800s)
 * under the key: `masking_policies:{organizationId}`
 *
 * Masking is applied in-place per rule priority (ascending). Rules targeting:
 *  - BODY → applied directly to the log body string
 *  - RESOURCE_ATTRIBUTES → applied to every attribute value
 *  - LOG_ATTRIBUTES → applied to every log attribute value
 *  - RESOURCE_ATTRIBUTE_KEY → applied to one specific attribute key
 *  - LOG_ATTRIBUTE_KEY → applied to one specific log attribute key
 *  - ALL → applied to body + all attribute values
 */

import { Injectable, Inject, Logger, Optional } from "@nestjs/common";
import { LogRecord } from "@/shared/clickhouse/clickhouse.service";
import {
  IDataMaskingPolicyRepository,
  DATA_MASKING_POLICY_REPOSITORY,
} from "../../domain/repositories/IDataMaskingPolicyRepository";
import {
  DataMaskingPolicy,
  DataMaskingPolicyProps,
} from "../../domain/aggregates/DataMaskingPolicy";
import {
  MaskingRule,
  TargetField,
} from "../../domain/value-objects/MaskingRule";
import {
  ICacheService,
  CACHE_SERVICE,
} from "@/shared/cache/interfaces/cache.interface";

const CACHE_TTL_SECONDS = 300; // 5 minutes — balances freshness with performance
const CACHE_KEY_PREFIX = "masking_policies:";
// Fail-closed sentinel: substituted for every maskable field when a record
// cannot be masked, so a raw (unmasked) value is never emitted to ClickHouse.
const REDACTED_FIELD = "[REDACTED]";

@Injectable()
export class DataMaskingService {
  private readonly logger = new Logger(DataMaskingService.name);

  constructor(
    @Inject(DATA_MASKING_POLICY_REPOSITORY)
    private readonly repository: IDataMaskingPolicyRepository,
    @Inject(CACHE_SERVICE)
    private readonly cache: ICacheService,
  ) {}

  /**
   * Apply all active masking policies for the given organization to a batch
   * of LogRecord objects. Returns a new array of masked records (original array
   * is NOT mutated).
   *
   * @param records  - Raw log records from OTLP ingestion
   * @param organizationId - The org whose masking policies should apply
   */
  async applyToLogs(
    records: LogRecord[],
    organizationId: string,
  ): Promise<LogRecord[]> {
    if (!records.length) return records;

    const policies = await this.loadActivePolicies(organizationId);
    if (!policies.length) return records;

    const rules = this.collectActiveRules(policies);
    if (!rules.length) return records;

    return records.map((record) => {
      try {
        return this.maskRecord(record, rules);
      } catch (err) {
        // FAIL CLOSED: a rule threw while masking this record (e.g. a malformed
        // rule). Never emit the raw record — redact every maskable field instead.
        this.logger.error(
          `Masking failed for a log record — FAILING CLOSED (redacting record): ${
            (err as Error).message
          }`,
        );
        return this.redactRecord(record);
      }
    });
  }

  /**
   * Apply all active masking rules for an organization to a single free-form
   * string (e.g. an LLM prompt/completion preview before persistence). Every
   * active rule's transform is applied regardless of its `targetField`, since
   * the input is unstructured text rather than a log record. Returns the input
   * unchanged when no policies/rules exist. Never throws — masking must never
   * break the calling ingest/emit path.
   */
  async maskText(text: string, organizationId: string): Promise<string> {
    if (!text) return text;
    try {
      const policies = await this.loadActivePolicies(organizationId);
      if (!policies.length) return text;
      const rules = this.collectActiveRules(policies);
      if (!rules.length) return text;
      let out = text;
      for (const rule of rules) {
        out = rule.apply(out);
      }
      return out;
    } catch (err) {
      this.logger.error(
        `maskText failed for org ${organizationId}: ${(err as Error).message}`,
      );
      // Fail closed: on error, redact entirely rather than leak raw text.
      return "[REDACTED]";
    }
  }

  /**
   * Invalidate the policy cache for an organization.
   * Called by CQRS handlers on create/update/delete.
   */
  async invalidateCache(organizationId: string): Promise<void> {
    await this.cache.delete(`${CACHE_KEY_PREFIX}${organizationId}`);
  }

  // ─── Private Helpers ──────────────────────────────────────────────────────

  private async loadActivePolicies(
    organizationId: string,
  ): Promise<DataMaskingPolicy[]> {
    const cacheKey = `${CACHE_KEY_PREFIX}${organizationId}`;

    try {
      const cached =
        await this.cache.get<DataMaskingPolicyProps[]>(cacheKey);
      if (cached) {
        // Cache values round-trip through JSON, so they come back as PLAIN
        // objects, not DataMaskingPolicy instances — `activeRules` and
        // `rule.apply()` would be missing. Reconstitute proper aggregates (which
        // in turn rebuild MaskingRule instances) so masking actually runs.
        return cached.map((raw) => new DataMaskingPolicy(raw));
      }

      const policies = await this.repository.findByOrganization(
        organizationId,
        true, // enabled only
      );
      await this.cache.set(cacheKey, policies, { ttl: CACHE_TTL_SECONDS });
      return policies;
    } catch (err) {
      // FAIL CLOSED: returning [] here would skip masking entirely and leak PII.
      // Propagate so the ingest caller drops/rejects the batch; maskText()
      // catches this and redacts its input instead of leaking raw text.
      this.logger.error(
        `Failed to load masking policies for org ${organizationId} — FAILING CLOSED: ${
          (err as Error).message
        }`,
      );
      throw new Error(
        `Masking policy load failed for org ${organizationId}: ${
          (err as Error).message
        }`,
      );
    }
  }

  private collectActiveRules(policies: DataMaskingPolicy[]): MaskingRule[] {
    // Policies are always reconstituted DataMaskingPolicy instances (both the
    // DB and cache-hit paths run through the aggregate constructor), so the
    // `activeRules` getter is guaranteed to exist.
    const rules: MaskingRule[] = [];
    for (const policy of policies) {
      if (policy.enabled) {
        rules.push(...policy.activeRules);
      }
    }
    // Sort all rules across all policies by priority ascending
    return rules.sort((a, b) => a.priority - b.priority);
  }

  /**
   * Fail-closed redaction of a single record: replaces the body and every
   * resource/log attribute value with the redaction sentinel. Used when masking
   * throws for a record so that raw PII is never emitted. Returns a NEW record
   * (original is not mutated).
   */
  private redactRecord(record: LogRecord): LogRecord {
    const redactValues = (
      attrs: Record<string, string> | undefined,
    ): Record<string, string> => {
      const out: Record<string, string> = {};
      for (const key of Object.keys(attrs ?? {})) {
        out[key] = REDACTED_FIELD;
      }
      return out;
    };

    return {
      ...record,
      body: REDACTED_FIELD,
      resource_attributes: redactValues(record.resource_attributes),
      log_attributes: redactValues(record.log_attributes),
    };
  }

  private maskRecord(record: LogRecord, rules: MaskingRule[]): LogRecord {
    // Shallow-clone the record so we don't mutate the original
    const masked: LogRecord = { ...record };

    // Clone attribute maps
    masked.resource_attributes = { ...record.resource_attributes };
    masked.log_attributes = { ...record.log_attributes };

    for (const rule of rules) {
      this.applyRule(masked, rule);
    }

    return masked;
  }

  private applyRule(record: LogRecord, rule: MaskingRule): void {
    switch (rule.targetField) {
      case TargetField.BODY:
        record.body = rule.apply(record.body);
        break;

      case TargetField.RESOURCE_ATTRIBUTES:
        for (const key of Object.keys(record.resource_attributes)) {
          record.resource_attributes[key] = rule.apply(
            record.resource_attributes[key],
          );
        }
        break;

      case TargetField.LOG_ATTRIBUTES:
        for (const key of Object.keys(record.log_attributes)) {
          record.log_attributes[key] = rule.apply(record.log_attributes[key]);
        }
        break;

      case TargetField.RESOURCE_ATTRIBUTE_KEY:
        if (rule.fieldKey && rule.fieldKey in record.resource_attributes) {
          record.resource_attributes[rule.fieldKey] = rule.apply(
            record.resource_attributes[rule.fieldKey],
          );
        }
        break;

      case TargetField.LOG_ATTRIBUTE_KEY:
        if (rule.fieldKey && rule.fieldKey in record.log_attributes) {
          record.log_attributes[rule.fieldKey] = rule.apply(
            record.log_attributes[rule.fieldKey],
          );
        }
        break;

      case TargetField.ALL:
        record.body = rule.apply(record.body);
        for (const key of Object.keys(record.resource_attributes)) {
          record.resource_attributes[key] = rule.apply(
            record.resource_attributes[key],
          );
        }
        for (const key of Object.keys(record.log_attributes)) {
          record.log_attributes[key] = rule.apply(record.log_attributes[key]);
        }
        break;
    }
  }
}

export const DATA_MASKING_SERVICE = Symbol("DATA_MASKING_SERVICE");
