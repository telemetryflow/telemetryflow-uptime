import type { ClickHouseSeed } from "../../../../../../../../database/shared/interfaces";
import { SeedRdsMysqlMetrics1724004000010 } from "./1724004000010-seed-rds-mysql-metrics";

export const DbAwsRdsMysqlClickHouseSeeds: (new () => ClickHouseSeed)[] = [
  SeedRdsMysqlMetrics1724004000010,
];

export { SeedRdsMysqlMetrics1724004000010 };
