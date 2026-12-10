import { DataSource } from "typeorm";
import { BaseSeed } from "@/database/shared/BaseSeed";
import { seedNetworkMap } from "./network-map.seed";

export class NetworkMapSeed extends BaseSeed {
  name = "NetworkMapSeed";
  moduleName = "monitoring-network-map";
  order = 1;

  async run(dataSource: DataSource): Promise<void> {
    await seedNetworkMap(dataSource);
  }
}

export const NetworkMapSeeds = [NetworkMapSeed];
