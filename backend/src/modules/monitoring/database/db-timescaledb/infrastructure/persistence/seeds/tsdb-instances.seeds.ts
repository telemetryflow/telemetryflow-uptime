import { DataSource } from "typeorm";
import { BaseSeed } from "@/database/shared/BaseSeed";
import { TsdbInstanceEntity } from "../entities/TsdbInstance.entity";
import { TsdbHypertableSnapshotEntity } from "../entities/TsdbHypertableSnapshot.entity";
import { TsdbJobSnapshotEntity } from "../entities/TsdbJobSnapshot.entity";

export class TsdbInstanceSeed extends BaseSeed {
  name = "tsdb-instances";
  moduleName = "monitoring-db-timescaledb";
  order = 1;
  dependencies: string[] = [];

  async run(dataSource: DataSource): Promise<void> {
    const DEFAULT_ORG_ID = "a0000000-0000-0000-0000-000000000001";

    const instanceRepo = dataSource.getRepository(TsdbInstanceEntity);
    const hypertableRepo = dataSource.getRepository(TsdbHypertableSnapshotEntity);
    const jobRepo = dataSource.getRepository(TsdbJobSnapshotEntity);

    const instances = [
      {
        name: "timescaledb-analytics-prod",
        host: "tsdb-prod.internal",
        port: 5432,
        databaseName: "analytics",
        pgVersion: "16.2",
        tsdbVersion: "2.14.2",
        status: "healthy",
        isDistributed: false,
        tags: { env: "production", team: "data-platform" },
      },
      {
        name: "timescaledb-iot-hub",
        host: "tsdb-iot.internal",
        port: 5432,
        databaseName: "iot_metrics",
        pgVersion: "16.1",
        tsdbVersion: "2.14.2",
        status: "healthy",
        isDistributed: true,
        tags: { env: "production", team: "iot" },
      },
    ];

    for (const inst of instances) {
      const existing = await instanceRepo.findOne({
        where: {
          name: inst.name,
          organizationId: DEFAULT_ORG_ID,
        } as any,
      });

      if (!existing) {
        const instance = instanceRepo.create({
          ...inst,
          organizationId: DEFAULT_ORG_ID,
          lastSeenAt: new Date(),
        } as any);
        const saved = await instanceRepo.save(instance) as unknown as TsdbInstanceEntity;
        this.log(`Created instance: ${inst.name}`);

        // Seed hypertable snapshots
        const hypertables = inst.databaseName === "analytics"
          ? [
              { hypertableSchema: "public", hypertableName: "events", numChunks: 720, uncompressedChunkCount: 12, compressedChunkCount: 708, totalSizeBytes: 45000000000, uncompressedTotalBytes: 180000000000, compressedTotalBytes: 45000000000, compressionRatio: 4.0, isCompressionEnabled: true, chunkInterval: "1 day" },
              { hypertableSchema: "public", hypertableName: "metrics", numChunks: 4320, uncompressedChunkCount: 48, compressedChunkCount: 4272, totalSizeBytes: 120000000000, uncompressedTotalBytes: 480000000000, compressedTotalBytes: 120000000000, compressionRatio: 4.0, isCompressionEnabled: true, chunkInterval: "6 hours" },
              { hypertableSchema: "public", hypertableName: "logs", numChunks: 1440, uncompressedChunkCount: 24, compressedChunkCount: 1416, totalSizeBytes: 90000000000, uncompressedTotalBytes: 360000000000, compressedTotalBytes: 90000000000, compressionRatio: 4.0, isCompressionEnabled: true, chunkInterval: "1 day" },
            ]
          : [
              { hypertableSchema: "public", hypertableName: "sensor_readings", numChunks: 2160, uncompressedChunkCount: 36, compressedChunkCount: 2124, totalSizeBytes: 60000000000, uncompressedTotalBytes: 240000000000, compressedTotalBytes: 60000000000, compressionRatio: 4.0, isCompressionEnabled: true, chunkInterval: "4 hours" },
              { hypertableSchema: "public", hypertableName: "device_telemetry", numChunks: 1080, uncompressedChunkCount: 18, compressedChunkCount: 1062, totalSizeBytes: 30000000000, uncompressedTotalBytes: 120000000000, compressedTotalBytes: 30000000000, compressionRatio: 4.0, isCompressionEnabled: true, chunkInterval: "8 hours" },
            ];

        for (const ht of hypertables) {
          const htEntity = hypertableRepo.create({
            ...ht,
            instanceId: saved.id,
          } as any);
          await hypertableRepo.save(htEntity);
        }

        // Seed job snapshots
        const jobs = [
          { jobId: 1001, applicationName: "compression_policy", scheduleInterval: "1 day", maxRuntime: "1 hour", lastRunStatus: "successful", lastRunStartedAt: new Date(Date.now() - 3600000), lastRunFinishedAt: new Date(Date.now() - 1800000), lastSuccessfulRun: new Date(Date.now() - 1800000), totalRuns: 30, totalFailures: 0 },
          { jobId: 1002, applicationName: "retention_policy", scheduleInterval: "1 day", maxRuntime: "30 minutes", lastRunStatus: "successful", lastRunStartedAt: new Date(Date.now() - 7200000), lastRunFinishedAt: new Date(Date.now() - 7000000), lastSuccessfulRun: new Date(Date.now() - 7000000), totalRuns: 30, totalFailures: 1 },
          { jobId: 1003, applicationName: "continuous_aggregate_refresh", scheduleInterval: "1 hour", maxRuntime: "10 minutes", lastRunStatus: "successful", lastRunStartedAt: new Date(Date.now() - 1800000), lastRunFinishedAt: new Date(Date.now() - 1500000), lastSuccessfulRun: new Date(Date.now() - 1500000), totalRuns: 720, totalFailures: 2 },
        ];

        for (const job of jobs) {
          const jobEntity = jobRepo.create({
            ...job,
            instanceId: saved.id,
          } as any);
          await jobRepo.save(jobEntity);
        }
      } else {
        this.logSkip(`Instance already exists: ${inst.name}`);
      }
    }

    this.logSuccess(`Seeded ${instances.length} TimescaleDB instances with hypertable and job snapshots`);
  }
}
