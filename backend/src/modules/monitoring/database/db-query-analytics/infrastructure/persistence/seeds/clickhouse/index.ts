import type { ClickHouseSeed } from "@/database/shared/interfaces";
import { SeedQanMetrics1724800000010 } from "./1724800000010-seed-qan-metrics";

export const DatabaseMonitoringClickHouseSeeds: (new () => ClickHouseSeed)[] = [
  SeedQanMetrics1724800000010,
];
