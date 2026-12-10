import type { PostgresSeed } from "../../../../../../../database/shared/interfaces";
import { ClickHouseInstanceSeed } from "./clickhouse-instances.seeds";

export const DbClickHouseInstanceSeeds: (new () => PostgresSeed)[] = [
  ClickHouseInstanceSeed,
];
