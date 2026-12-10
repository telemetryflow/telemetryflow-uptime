import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Logger, NotFoundException } from "@nestjs/common";
import { SyncAuroraTopologyCommand } from "../commands/sync-aurora-topology.command";
import { TypeormAuroraClusterRepository } from "../../infrastructure/persistence/repositories/typeorm-aurora-cluster.repository";
import { TypeormAuroraInstanceRepository } from "../../infrastructure/persistence/repositories/typeorm-aurora-instance.repository";
import { AuroraClickHouseService } from "../../infrastructure/services/AuroraClickHouse.service";

@CommandHandler(SyncAuroraTopologyCommand)
export class SyncAuroraTopologyHandler implements ICommandHandler<SyncAuroraTopologyCommand> {
  private readonly logger = new Logger(SyncAuroraTopologyHandler.name);

  constructor(
    private readonly clusterRepo: TypeormAuroraClusterRepository,
    private readonly instanceRepo: TypeormAuroraInstanceRepository,
    private readonly chService: AuroraClickHouseService,
  ) {}

  async execute(command: SyncAuroraTopologyCommand): Promise<{
    failoverDetected: boolean;
    instancesAdded: number;
    instancesRemoved: number;
  }> {
    try {
      const cluster = await this.clusterRepo.findById(command.clusterId);

      if (!cluster) {
        throw new NotFoundException(
          `Aurora cluster '${command.clusterId}' not found`,
        );
      }

      if (cluster.organizationId !== command.organizationId) {
        throw new NotFoundException(
          `Aurora cluster '${command.clusterId}' not found for this organization`,
        );
      }

      const now = new Date();
      let failoverDetected = false;
      let instancesAdded = 0;
      let instancesRemoved = 0;

      // --- Detect failover (writer change) ---
      if (
        command.writer &&
        cluster.writerInstanceId &&
        cluster.writerInstanceId !== command.writer.instanceIdentifier
      ) {
        failoverDetected = true;

        await this.chService.insertEvents([
          {
            timestamp: now.toISOString(),
            organization_id: command.organizationId,
            cluster_identifier: cluster.clusterIdentifier,
            event_type: "failover",
            event_data: JSON.stringify({
              previousWriter: cluster.writerInstanceId,
              newWriter: command.writer.instanceIdentifier,
              failoverType: "automatic",
            }),
            severity: "warning",
          },
        ]);

        this.logger.warn(
          `Failover detected on cluster '${cluster.clusterIdentifier}': ` +
          `${cluster.writerInstanceId} -> ${command.writer.instanceIdentifier}`,
        );
      }

      // --- Detect instance additions and removals ---
      const currentInstances = await this.instanceRepo.findByClusterTopologyId(command.clusterId);
      const currentIdentifiers = new Set(currentInstances.map((i) => i.instanceIdentifier));

      const newInstanceIdentifiers = new Set<string>();
      if (command.writer) newInstanceIdentifiers.add(command.writer.instanceIdentifier);
      for (const r of command.readers) newInstanceIdentifiers.add(r.instanceIdentifier);

      // Find removed instances (present in PG but not in sync data)
      for (const existing of currentInstances) {
        if (!newInstanceIdentifiers.has(existing.instanceIdentifier)) {
          await this.instanceRepo.delete(existing.id);
          instancesRemoved++;
        }
      }

      // Find added instances (present in sync data but not in PG)
      const writerIdentifier = command.writer?.instanceIdentifier ?? "";

      // Upsert writer instance
      if (command.writer) {
        const existingWriter = currentInstances.find(
          (i) => i.instanceIdentifier === command.writer!.instanceIdentifier,
        );

        if (!existingWriter) {
          instancesAdded++;
        }

        await this.instanceRepo.save({
          ...(existingWriter ?? {}),
          organizationId: command.organizationId,
          clusterTopologyId: command.clusterId,
          instanceIdentifier: command.writer.instanceIdentifier,
          instanceArn: command.writer.instanceArn ?? existingWriter?.instanceArn,
          instanceClass: command.writer.instanceClass ?? existingWriter?.instanceClass,
          role: "writer",
          availabilityZone: command.writer.availabilityZone ?? existingWriter?.availabilityZone,
          status: command.writer.status ?? existingWriter?.status ?? "available",
          engineVersion: command.writer.engineVersion ?? existingWriter?.engineVersion,
          promotionTier: command.writer.promotionTier ?? existingWriter?.promotionTier ?? 0,
          lastStatusSyncAt: now,
        });
      }

      // Upsert reader instances
      for (const reader of command.readers) {
        const existingReader = currentInstances.find(
          (i) => i.instanceIdentifier === reader.instanceIdentifier,
        );

        if (!existingReader) {
          instancesAdded++;
        }

        await this.instanceRepo.save({
          ...(existingReader ?? {}),
          organizationId: command.organizationId,
          clusterTopologyId: command.clusterId,
          instanceIdentifier: reader.instanceIdentifier,
          instanceArn: reader.instanceArn ?? existingReader?.instanceArn,
          instanceClass: reader.instanceClass ?? existingReader?.instanceClass,
          role: "reader",
          availabilityZone: reader.availabilityZone ?? existingReader?.availabilityZone,
          status: reader.status ?? existingReader?.status ?? "available",
          engineVersion: reader.engineVersion ?? existingReader?.engineVersion,
          promotionTier: reader.promotionTier ?? existingReader?.promotionTier ?? 1,
          lastStatusSyncAt: now,
        });
      }

      // --- Update cluster topology record ---
      const readerInstanceIds = command.readers.map((r) => r.instanceIdentifier);

      await this.clusterRepo.save({
        ...cluster,
        writerInstanceId: command.writer?.instanceIdentifier ?? cluster.writerInstanceId,
        readerInstanceIds,
        clusterEndpoint: command.endpoints.clusterEndpoint ?? cluster.clusterEndpoint,
        readerEndpoint: command.endpoints.readerEndpoint ?? cluster.readerEndpoint,
        customEndpoints: command.endpoints.customEndpoints ?? cluster.customEndpoints,
        availabilityZones: command.availabilityZones,
        lastTopologySyncAt: now,
      });

      this.logger.log(
        `Synced topology for cluster '${cluster.clusterIdentifier}': ` +
        `failover=${failoverDetected}, added=${instancesAdded}, removed=${instancesRemoved}`,
      );

      return { failoverDetected, instancesAdded, instancesRemoved };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(
        `Failed to sync topology for cluster '${command.clusterId}': ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }
}
