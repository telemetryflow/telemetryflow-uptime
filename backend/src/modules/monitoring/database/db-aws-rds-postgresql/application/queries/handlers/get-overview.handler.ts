import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { GetOverviewQuery } from '../get-overview.query';
import { RdsPostgresqlInstanceTypeOrmRepository } from '../../../infrastructure/persistence/typeorm/rds-postgresql-instance.typeorm-repository';
import { RdsPostgresqlMetricsClickHouseRepository } from '../../../infrastructure/persistence/clickhouse/rds-postgresql-metrics.clickhouse-repository';

@QueryHandler(GetOverviewQuery)
export class GetOverviewHandler implements IQueryHandler<GetOverviewQuery> {
  constructor(
    private readonly instanceRepo: RdsPostgresqlInstanceTypeOrmRepository,
    private readonly metricsRepo: RdsPostgresqlMetricsClickHouseRepository,
  ) {}

  async execute(query: GetOverviewQuery) {
    const instances = await this.instanceRepo.findByOrganization(query.organizationId);

    const totalInstances = instances.length;
    const statusBreakdown: Record<string, number> = {};
    for (const inst of instances) {
      const status = inst.dbInstanceStatus ?? 'unknown';
      statusBreakdown[status] = (statusBreakdown[status] ?? 0) + 1;
    }

    const replicaCount = instances.filter((i) => !!i.readReplicaSourceIdentifier).length;

    const timeStart = query.timeStart ?? new Date(Date.now() - 300_000);
    const timeEnd = query.timeEnd ?? new Date();

    let avgCpu: number | null = null;
    let totalConnections = 0;
    let totalAllocatedStorageGB = 0;
    let highLagCount = 0;
    let maxTransactionIdUsage: number | null = null;
    let totalWalDiskUsageGB: number | null = null;

    if (instances.length > 0) {
      const cpuValues: number[] = [];
      const connValues: number[] = [];

      for (const inst of instances) {
        const latest = await this.metricsRepo.getLatestMetrics(
          inst.id,
          query.organizationId,
          ['CPUUtilization', 'DatabaseConnections', 'ReplicaLag', 'MaximumUsedTransactionIDs', 'TransactionLogsDiskUsage'],
        );

        const cpu = latest.find((m) => m.metricName === 'CPUUtilization')?.value;
        const conn = latest.find((m) => m.metricName === 'DatabaseConnections')?.value;
        const replicaLag = latest.find((m) => m.metricName === 'ReplicaLag')?.value;
        const maxUsedXid = latest.find((m) => m.metricName === 'MaximumUsedTransactionIDs')?.value;
        const walDisk = latest.find((m) => m.metricName === 'TransactionLogsDiskUsage')?.value;

        if (cpu !== undefined) cpuValues.push(cpu);
        if (conn !== undefined) connValues.push(conn);
        if (replicaLag !== undefined && replicaLag > 30) highLagCount++;
        if (maxUsedXid !== undefined) {
          if (maxTransactionIdUsage === null || maxUsedXid > maxTransactionIdUsage) {
            maxTransactionIdUsage = maxUsedXid;
          }
        }
        if (walDisk !== undefined) {
          if (totalWalDiskUsageGB === null) totalWalDiskUsageGB = 0;
          totalWalDiskUsageGB += walDisk / 1073741824;
        }

        if (inst.allocatedStorage) {
          totalAllocatedStorageGB += inst.allocatedStorage;
        }
      }

      avgCpu = cpuValues.length > 0
        ? Math.round((cpuValues.reduce((a, b) => a + b, 0) / cpuValues.length) * 100) / 100
        : null;
      totalConnections = connValues.reduce((a, b) => a + b, 0);
    }

    return {
      organizationId: query.organizationId,
      totalInstances,
      statusBreakdown,
      replicaCount,
      avgCpuUtilizationPct: avgCpu,
      totalConnections,
      totalAllocatedStorageGB,
      highReplicaLagCount: highLagCount,
      maxTransactionIdUsage,
      totalWalDiskUsageGB,
      timeStart: timeStart.toISOString(),
      timeEnd: timeEnd.toISOString(),
    };
  }
}
