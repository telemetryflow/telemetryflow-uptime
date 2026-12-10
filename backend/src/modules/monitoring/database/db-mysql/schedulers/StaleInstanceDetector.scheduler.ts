import { Injectable } from "@nestjs/common";
import { Cron } from "@nestjs/schedule";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, LessThan } from "typeorm";
import { DatabaseInstanceEntity } from "../infrastructure/persistence/entities/DatabaseInstance.entity";

@Injectable()
export class StaleInstanceDetectorScheduler {
  constructor(
    @InjectRepository(DatabaseInstanceEntity)
    private readonly repo: Repository<DatabaseInstanceEntity>,
  ) {}

  @Cron("0 * * * * *")
  async detectStaleInstances(): Promise<void> {
    const staleThreshold = new Date(Date.now() - 5 * 60 * 1000);
    const instances = await this.repo.find({
      where: [
        {
          status: "online",
          lastSeenAt: LessThan(staleThreshold),
          deletedAt: null as any,
        },
        {
          status: "degraded",
          lastSeenAt: LessThan(staleThreshold),
          deletedAt: null as any,
        },
      ],
    });

    for (const instance of instances) {
      await this.repo.update(instance.id, {
        status: "offline",
        updatedAt: new Date(),
      });
    }
  }
}
