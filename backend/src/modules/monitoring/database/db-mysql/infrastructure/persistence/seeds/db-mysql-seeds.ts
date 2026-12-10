import { Logger } from "@nestjs/common";
import { DataSource } from "typeorm";

/**
 * DbMysqlSeeds
 *
 * No-op seed. MySQL/MariaDB/Percona instances are auto-discovered by the
 * monitoring agent, so no fake seed instances are created here.
 */
export class DbMysqlSeeds {
  private readonly logger = new Logger(DbMysqlSeeds.name);

  async run(_dataSource: DataSource): Promise<void> {
    this.logger.log(
      "MySQL/MariaDB/Percona instances are auto-discovered by the monitoring agent — skipping seed",
    );
  }
}

export const DbMysqlSeedsConstructor = DbMysqlSeeds;
export const DbMysqlSeedArray = [DbMysqlSeeds];
