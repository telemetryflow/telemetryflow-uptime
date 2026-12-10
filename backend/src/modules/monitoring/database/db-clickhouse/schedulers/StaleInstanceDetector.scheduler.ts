import { Injectable, Logger } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, LessThan, IsNull } from "typeorm";
import { DatabaseInstanceEntity } from "../../db-inventory/infrastructure/persistence/entities/DatabaseInstance.entity";

const STALE_THRESHOLD_MS = parseInt(process.env.DB_STALE_THRESHOLD_MS ?? `${5 * 60 * 1000}`, 10);
const STALE_CRON = process.env.DB_STALE_CRON ?? CronExpression.EVERY_MINUTE;

@Injectable()
export class StaleInstanceDetectorScheduler {
  private readonly logger = new Logger(StaleInstanceDetectorScheduler.name);

  constructor(
    @InjectRepository(DatabaseInstanceEntity)
    private readonly repo: Repository<DatabaseInstanceEntity>,
  ) {}

  @Cron(STALE_CRON)
  async detectStaleInstances(): Promise<void> {
    const staleThreshold = new Date(Date.now() - STALE_THRESHOLD_MS);
    let processed = 0;
    let errors = 0;

    try {
      const instances = await this.repo.find({
        where: [
          {
            type: "clickhouse",
            status: "healthy",
            lastSeenAt: LessThan(staleThreshold),
            deletedAt: IsNull() as any,
          },
          {
            type: "clickhouse",
            status: "degraded",
            lastSeenAt: LessThan(staleThreshold),
            deletedAt: IsNull() as any,
          },
        ],
      });

      this.logger.log(`Found ${instances.length} stale ClickHouse instances (threshold: ${STALE_THRESHOLD_MS}ms)`);

      for (const instance of instances) {
        try {
          await this.repo.update(instance.id, {
            status: "unreachable",
            updatedAt: new Date(),
          });
          processed++;
        } catch (error) {
          errors++;
          this.logger.error(
            `Failed to mark instance ${instance.id} as unreachable: ${error.message}`,
            error.stack,
          );
        }
      }

      if (processed > 0 || errors > 0) {
        this.logger.log(`Stale detection complete: ${processed} marked unreachable, ${errors} errors`);
      }
    } catch (error) {
      this.logger.error(`Stale instance detection failed: ${error.message}`, error.stack);
    }
  }
}
