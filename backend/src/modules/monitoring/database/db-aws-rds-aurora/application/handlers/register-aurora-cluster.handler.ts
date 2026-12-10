import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Logger, ConflictException } from "@nestjs/common";
import { RegisterAuroraClusterCommand } from "../commands/register-aurora-cluster.command";
import { TypeormAuroraClusterRepository } from "../../infrastructure/persistence/repositories/typeorm-aurora-cluster.repository";

@CommandHandler(RegisterAuroraClusterCommand)
export class RegisterAuroraClusterHandler implements ICommandHandler<RegisterAuroraClusterCommand> {
  private readonly logger = new Logger(RegisterAuroraClusterHandler.name);

  constructor(
    private readonly clusterRepo: TypeormAuroraClusterRepository,
  ) {}

  async execute(command: RegisterAuroraClusterCommand): Promise<{ id: string }> {
    try {
      const existing = await this.clusterRepo.findByOrgAndIdentifier(
        command.organizationId,
        command.clusterIdentifier,
      );

      if (existing) {
        throw new ConflictException(
          `Aurora cluster '${command.clusterIdentifier}' already registered for this organization`,
        );
      }

      const clusterArn = `arn:aws:rds:*:${command.awsRegion ?? "us-east-1"}:cluster:${command.clusterIdentifier}`;

      const entity = await this.clusterRepo.save({
        organizationId: command.organizationId,
        workspaceId: command.workspaceId ?? null,
        dbConnectionId: "", // placeholder until DB connection is linked
        clusterArn,
        clusterIdentifier: command.clusterIdentifier,
        engineType: command.engineType,
        engineVersion: command.engineVersion ?? null,
        clusterStatus: "available",
        writerInstanceId: null,
        readerInstanceIds: [],
        clusterEndpoint: null,
        readerEndpoint: null,
        customEndpoints: [],
        availabilityZones: [],
        isServerlessV2: command.isServerlessV2 ?? false,
        minAcu: command.minAcu ?? null,
        maxAcu: command.maxAcu ?? null,
        isGlobalDatabase: command.isGlobalDatabase ?? false,
        lastTopologySyncAt: null,
      });

      this.logger.log(
        `Registered Aurora cluster '${command.clusterIdentifier}' (id=${entity.id}) for org=${command.organizationId}`,
      );

      return { id: entity.id };
    } catch (error) {
      if (error instanceof ConflictException) throw error;
      this.logger.error(
        `Failed to register Aurora cluster '${command.clusterIdentifier}': ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }
}
