import { CreateAnomalyBaselineTables1723000000010 } from "./1723000000010-CreateAnomalyBaselineTables";
import { CreateAnomalyEventTables1723000000011 } from "./1723000000011-CreateAnomalyEventTables";
import { CreatePredictionTables1723000000020 } from "../../../../../predictive-maintenance/infrastructure/persistence/migrations/clickhouse/1723000000020-CreatePredictionTables";

export const AIIntelligenceClickHouseMigrations = [
  CreateAnomalyBaselineTables1723000000010,
  CreateAnomalyEventTables1723000000011,
  CreatePredictionTables1723000000020,
];
