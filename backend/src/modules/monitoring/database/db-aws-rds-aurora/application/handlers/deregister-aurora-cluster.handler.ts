import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Logger, NotFoundException } from "@nestjs/common";
import { DeregisterAuroraClusterCommand } from "../commands/deregister-aurora-cluster.command";
import { TypeormAuroraClusterRepository } from "../../infrastructure/persistence/repositories/typeorm-aurora-cluster.repository";
import { TypeormAuroraInstanceRepository } from "../../infrastructure/persistence/repositories/typeorm-aurora-instance.repository";

@CommandHandler(DeregisterAuroraClusterCommand)
export class DeregisterAuroraClusterHandler implements ICommandHandler<DeregisterAuroraClusterCommand> {
  private readonly logger = new Logger(DeregisterAuroraClusterHandler.name);

  constructor(
    private readonly clusterRepo: TypeormAuroraClusterRepository,
    private readonly instanceRepo: TypeormAuroraInstanceRepository,
  ) {}

  async execute(command: DeregisterAuroraClusterCommand): Promise<{ id: string; deregisteredInstances: number }> {
    try {
      const existing = await this.clusterRepo.findById(command.clusterId);

      if (!existing) {
        throw new NotFoundException(
          `Aurora cluster '${command.clusterId}' not found`,
        );
      }

      if (existing.organizationId !== command.organizationId) {
        throw new NotFoundException(
          `Aurora cluster '${command.clusterId}' not found for this organization`,
        );
      }

      // Soft-delete all instances belonging to this cluster
      await this.instanceRepo.deleteByCluster(command.clusterId);
      const instanceCount = await this.instanceRepo.countByCluster(command.clusterId);

      // Soft-delete the cluster itself
      await this.clusterRepo.delete(command.clusterId);

      this.logger.log(
        `Deregistered Aurora cluster '${existing.clusterIdentifier}' (id=${command.clusterId}) and ${instanceCount} instances`,
      );

      return { id: command.clusterId, deregisteredInstances: instanceCount };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(
        `Failed to deregister Aurora cluster '${command.clusterId}': ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }
}
