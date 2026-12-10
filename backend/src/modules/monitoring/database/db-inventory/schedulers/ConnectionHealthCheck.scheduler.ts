import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { EventBus } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import {
  IDatabaseInstanceRepository,
  DATABASE_INSTANCE_REPOSITORY,
} from '../domain/repositories/IDatabaseInstanceRepository';
import {
  IInventoryEventRepository,
  INVENTORY_EVENT_REPOSITORY,
} from '../domain/repositories/IInventoryEventRepository';
import { InstanceStatusChangedEvent } from '../domain/events/InstanceStatusChanged.event';
import { ConnectionTesterService } from '../application/services/ConnectionTester.service';
import { CredentialEncryptionService } from '../application/services/CredentialEncryption.service';

/** Instance types the ConnectionTesterService can actually dial. */
const PROBEABLE_TYPES = new Set([
  'mysql',
  'mariadb',
  'percona',
  'rds-mysql',
  'rds-mariadb',
  'aurora-mysql',
  'postgresql',
  'aurora-postgresql',
  'timescaledb',
  'cockroachdb',
  'mongodb',
  'mongodb-atlas',
  'mssql',
  'clickhouse',
  'sqlite3',
]);

const CREDENTIAL_FIELDS = [
  'password',
  'secretAccessKey',
  'apiSecret',
  'apiKey',
] as const;

/**
 * Per-minute connection health check for every registered database instance.
 *
 * Runs a REAL engine-level connection test (same path as the manual
 * "Test Connection" button) for each instance, then:
 *   - reachable  → markOnline() (refreshes lastSeenAt, resets errorCount)
 *   - unreachable → markOffline() + incrementError()
 *
 * This is the authoritative status source: the stale-instance detector can
 * no longer flip a healthy instance to offline just because no poller
 * touched lastSeenAt — this scheduler refreshes it every minute.
 *
 * Events are recorded only on status TRANSITIONS (not every cycle) to keep
 * the inventory event log signal-dense.
 */
@Injectable()
export class ConnectionHealthCheckScheduler {
  private readonly logger = new Logger(ConnectionHealthCheckScheduler.name);
  private running = false;
  private readonly concurrency = 5;

  constructor(
    @Inject(DATABASE_INSTANCE_REPOSITORY)
    private readonly repo: IDatabaseInstanceRepository,
    @Inject(INVENTORY_EVENT_REPOSITORY)
    private readonly eventRepo: IInventoryEventRepository,
    private readonly tester: ConnectionTesterService,
    private readonly encryption: CredentialEncryptionService,
    private readonly eventBus: EventBus,
  ) {}

  @Cron(CronExpression.EVERY_MINUTE)
  async checkAllInstances(): Promise<void> {
    if (this.running) {
      this.logger.debug('Previous health-check cycle still running — skipping');
      return;
    }
    this.running = true;
    try {
      const candidates = await this.repo.findHealthCheckCandidates();
      const probeable = candidates.filter((i) => PROBEABLE_TYPES.has(i.type));
      if (probeable.length === 0) return;

      for (let i = 0; i < probeable.length; i += this.concurrency) {
        const batch = probeable.slice(i, i + this.concurrency);
        await Promise.all(batch.map((instance) => this.checkOne(instance)));
      }
    } catch (err: any) {
      this.logger.error(`Health-check cycle failed: ${err?.message ?? err}`);
    } finally {
      this.running = false;
    }
  }

  private async checkOne(instance: any): Promise<void> {
    try {
      const config = { ...(instance.connectionConfig as any) };

      // Decrypt stored credentials; skip instances whose secrets are
      // masked — they cannot be tested headlessly.
      for (const field of CREDENTIAL_FIELDS) {
        if (config[field] === '***') return;
        if (config[field] && typeof config[field] === 'string') {
          try {
            config[field] = this.encryption.decrypt(config[field]);
          } catch {
            // Value was stored plaintext — use as-is.
          }
        }
      }

      const oldStatus = instance.status;
      const result = await this.tester.test(instance.type, config);

      if (result.success) {
        instance.markOnline(result.version?.substring(0, 50));
      } else {
        instance.markOffline();
        instance.incrementError(result.error ?? 'Connection failed');
      }
      await this.repo.save(instance);

      if (oldStatus !== instance.status) {
        this.logger.log(
          `${instance.name} (${instance.type}): ${oldStatus} → ${instance.status}` +
            (result.success ? '' : ` — ${result.error}`),
        );
        await this.eventRepo.insert({
          timestamp: new Date(),
          eventType: 'status_changed',
          instanceId: instance.id.value,
          instanceType: instance.type,
          instanceName: instance.name,
          actor: 'system:health-checker',
          oldValue: oldStatus,
          newValue: instance.status,
          organizationId: instance.organizationId,
        });
        this.eventBus.publish(
          new InstanceStatusChangedEvent(
            instance.id.value,
            instance.type,
            oldStatus,
            instance.status,
            'health-check',
          ),
        );
      }
    } catch (err: any) {
      this.logger.error(
        `Health check failed for ${instance?.name ?? 'instance'}: ${err?.message ?? err}`,
      );
    }
  }
}
