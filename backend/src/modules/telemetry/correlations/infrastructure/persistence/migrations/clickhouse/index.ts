import { CreateSignalCorrelationsTable1708000000020 } from './1708000000020-CreateSignalCorrelationsTable';
import { AddCorrelationsIntervalViews1708000000021 } from './1708000000021-AddCorrelationsIntervalViews';

export const CorrelationsClickHouseMigrations = [
  CreateSignalCorrelationsTable1708000000020,
  AddCorrelationsIntervalViews1708000000021,
];

export const CorrelationsClickHouseMigrationConfig = {
  moduleName: 'telemetry-correlations',
  database: 'clickhouse' as const,
  migrations: CorrelationsClickHouseMigrations,
};

export { CreateSignalCorrelationsTable1708000000020 };
export { AddCorrelationsIntervalViews1708000000021 };
