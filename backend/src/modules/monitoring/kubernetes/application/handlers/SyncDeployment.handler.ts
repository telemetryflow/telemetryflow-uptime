import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Inject, Logger } from "@nestjs/common";
import { SyncDeploymentCommand } from "../commands";
import { KubernetesDeployment } from "../../domain/entities/KubernetesDeployment";
import {
  IDeploymentRepository,
  DEPLOYMENT_REPOSITORY,
} from "../../domain/repositories";

@CommandHandler(SyncDeploymentCommand)
export class SyncDeploymentHandler implements ICommandHandler<SyncDeploymentCommand> {
  private readonly logger = new Logger(SyncDeploymentHandler.name);

  constructor(
    @Inject(DEPLOYMENT_REPOSITORY)
    private readonly deploymentRepository: IDeploymentRepository,
  ) {}

  async execute(command: SyncDeploymentCommand): Promise<void> {
    const existingDeployment = await this.deploymentRepository.findByName(
      command.clusterId,
      command.namespaceId,
      command.name,
    );

    if (existingDeployment) {
      // Update existing deployment
      const updatedDeployment = KubernetesDeployment.reconstitute({
        id: existingDeployment.getId(),
        clusterId: command.clusterId,
        namespaceId: command.namespaceId,
        organizationId: command.organizationId,
        name: command.name,
        uid: command.uid,
        replicas: command.replicas,
        readyReplicas: command.readyReplicas,
        availableReplicas: command.availableReplicas,
        unavailableReplicas: command.unavailableReplicas,
        updatedReplicas: command.updatedReplicas,
        strategy: command.strategy,
        containers: command.containers,
        labels: command.labels,
        annotations: command.annotations,
        selector: command.selector,
        conditions: command.conditions,
        generation: command.generation,
        observedGeneration: command.observedGeneration,
        createdAt: existingDeployment.getCreatedAt(),
        updatedAt: new Date(),
      });

      await this.deploymentRepository.save(updatedDeployment);
      this.logger.debug(
        `Updated deployment ${command.name} in cluster ${command.clusterId}`,
      );
    } else {
      // Create new deployment
      const newDeployment = KubernetesDeployment.create({
        id: command.id,
        clusterId: command.clusterId,
        namespaceId: command.namespaceId,
        organizationId: command.organizationId,
        name: command.name,
        uid: command.uid,
        replicas: command.replicas,
        readyReplicas: command.readyReplicas,
        availableReplicas: command.availableReplicas,
        unavailableReplicas: command.unavailableReplicas,
        updatedReplicas: command.updatedReplicas,
        strategy: command.strategy,
        containers: command.containers,
        labels: command.labels,
        annotations: command.annotations,
        selector: command.selector,
        conditions: command.conditions,
        generation: command.generation,
        observedGeneration: command.observedGeneration,
      });

      await this.deploymentRepository.save(newDeployment);
      this.logger.debug(
        `Created deployment ${command.name} in cluster ${command.clusterId}`,
      );
    }
  }
}
