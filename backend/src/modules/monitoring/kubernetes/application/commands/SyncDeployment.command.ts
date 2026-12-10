import {
  DeploymentStrategy,
  DeploymentContainerSpec,
  DeploymentCondition,
} from "../../domain/entities/KubernetesDeployment";

export class SyncDeploymentCommand {
  constructor(
    public readonly id: string,
    public readonly clusterId: string,
    public readonly namespaceId: string,
    public readonly organizationId: string,
    public readonly name: string,
    public readonly uid: string | undefined,
    public readonly replicas: number,
    public readonly readyReplicas: number,
    public readonly availableReplicas: number,
    public readonly unavailableReplicas: number,
    public readonly updatedReplicas: number,
    public readonly strategy: DeploymentStrategy,
    public readonly containers: DeploymentContainerSpec[],
    public readonly labels: Record<string, string>,
    public readonly annotations: Record<string, string>,
    public readonly selector: Record<string, string>,
    public readonly conditions: DeploymentCondition[],
    public readonly generation: number,
    public readonly observedGeneration?: number,
  ) {}
}
