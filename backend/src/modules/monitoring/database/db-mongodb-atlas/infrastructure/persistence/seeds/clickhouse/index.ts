import { BaseSeed } from "@/database/shared/BaseSeed";
import { DataSource } from "typeorm";

const DEFAULT_ORG_ID = "a0000000-0000-0000-0000-000000000001";
const DEFAULT_WORKSPACE_ID = "b0000000-0000-0000-0000-000000000001";
const CONNECTION_ID = "c0000001-0000-0000-0000-000000000001";

class MongodbAtlasMetricsSeed extends BaseSeed {
  name = "mongodb-atlas-metrics-seed";
  moduleName = "monitoring-db-mongodb-atlas";
  order = 1;
  dependencies: string[] = [];

  async run(dataSource: DataSource): Promise<void> {
    this.log("MongoDB Atlas ClickHouse metrics seed skipped (inserted by collector at runtime)");
    this.logSuccess("Atlas ClickHouse seed placeholder ready");
  }
}

export const DbMongodbAtlasClickHouseSeeds = [MongodbAtlasMetricsSeed];
