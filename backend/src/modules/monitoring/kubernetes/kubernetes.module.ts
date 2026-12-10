import { Module } from "@nestjs/common";
import { CqrsModule } from "@nestjs/cqrs";
import { TypeOrmModule } from "@nestjs/typeorm";
import { ApiKeysModule } from "@/modules/api-keys/api-keys.module";
import { KubernetesTopologyModule } from "./topology/kubernetes-topology.module";

// Entities
import {
  KubernetesClusterEntity,
  KubernetesNodeEntity,
  KubernetesNamespaceEntity,
  KubernetesPodEntity,
  KubernetesDeploymentEntity,
  KubernetesPVEntity,
  KubernetesPVCEntity,
  KubernetesWorkloadEntity,
  KubernetesServiceEntity,
  KubernetesEventEntity,
  KubernetesIngressEntity,
  KubernetesGatewayEntity,
  KubernetesHttpRouteEntity,
  KubernetesHelmReleaseEntity,
  KubernetesNetworkPolicyEntity,
} from "./infrastructure/persistence/entities";

// Repositories
import {
  ClusterRepository,
  NodeRepository,
  NamespaceRepository,
  PodRepository,
  DeploymentRepository,
  PVRepository,
  PVCRepository,
  WorkloadRepository,
  KubernetesServiceRepository,
  EventRepository,
  KubernetesIngressRepository,
  KubernetesGatewayRepository,
  KubernetesHttpRouteRepository,
} from "./infrastructure/persistence";

// Handlers
import {
  KubernetesCommandHandlers,
  KubernetesQueryHandlers,
} from "./application/handlers";

// Controllers
import {
  ClusterController,
  DeploymentController,
  StorageController,
  PrometheusWriteController,
  NetworkResourcesController,
  AgentProxyController,
  KubernetesStateController,
} from "./presentation/controllers";
import { KubernetesStateService } from "./application/services/KubernetesStateService";

// Repository tokens
import {
  CLUSTER_REPOSITORY,
  NODE_REPOSITORY,
  NAMESPACE_REPOSITORY,
  POD_REPOSITORY,
  DEPLOYMENT_REPOSITORY,
  PV_REPOSITORY,
  PVC_REPOSITORY,
  WORKLOAD_REPOSITORY,
  KUBERNETES_SERVICE_REPOSITORY,
  EVENT_REPOSITORY,
  KUBERNETES_INGRESS_REPOSITORY,
  KUBERNETES_GATEWAY_REPOSITORY,
  KUBERNETES_HTTP_ROUTE_REPOSITORY,
} from "./domain/repositories";

@Module({
  imports: [
    CqrsModule,
    ApiKeysModule,
    KubernetesTopologyModule,
    TypeOrmModule.forFeature([
      KubernetesClusterEntity,
      KubernetesNodeEntity,
      KubernetesNamespaceEntity,
      KubernetesPodEntity,
      KubernetesDeploymentEntity,
      KubernetesPVEntity,
      KubernetesPVCEntity,
      KubernetesWorkloadEntity,
      KubernetesServiceEntity,
      KubernetesEventEntity,
      KubernetesIngressEntity,
      KubernetesGatewayEntity,
      KubernetesHttpRouteEntity,
      KubernetesHelmReleaseEntity,
      KubernetesNetworkPolicyEntity,
    ]),
  ],
  controllers: [ClusterController, DeploymentController, StorageController, PrometheusWriteController, NetworkResourcesController, AgentProxyController, KubernetesStateController],
  providers: [
    // Command & Query Handlers
    ...KubernetesCommandHandlers,
    ...KubernetesQueryHandlers,
    KubernetesStateService,
    // Repositories
    { provide: CLUSTER_REPOSITORY, useClass: ClusterRepository },
    { provide: NODE_REPOSITORY, useClass: NodeRepository },
    { provide: NAMESPACE_REPOSITORY, useClass: NamespaceRepository },
    { provide: POD_REPOSITORY, useClass: PodRepository },
    { provide: DEPLOYMENT_REPOSITORY, useClass: DeploymentRepository },
    { provide: PV_REPOSITORY, useClass: PVRepository },
    { provide: PVC_REPOSITORY, useClass: PVCRepository },
    { provide: WORKLOAD_REPOSITORY, useClass: WorkloadRepository },
    {
      provide: KUBERNETES_SERVICE_REPOSITORY,
      useClass: KubernetesServiceRepository,
    },
    { provide: EVENT_REPOSITORY, useClass: EventRepository },
    { provide: KUBERNETES_INGRESS_REPOSITORY, useClass: KubernetesIngressRepository },
    { provide: KUBERNETES_GATEWAY_REPOSITORY, useClass: KubernetesGatewayRepository },
    { provide: KUBERNETES_HTTP_ROUTE_REPOSITORY, useClass: KubernetesHttpRouteRepository },
  ],
  exports: [
    CLUSTER_REPOSITORY,
    NODE_REPOSITORY,
    NAMESPACE_REPOSITORY,
    POD_REPOSITORY,
    DEPLOYMENT_REPOSITORY,
    PV_REPOSITORY,
    PVC_REPOSITORY,
    WORKLOAD_REPOSITORY,
    KUBERNETES_SERVICE_REPOSITORY,
    EVENT_REPOSITORY,
    KUBERNETES_INGRESS_REPOSITORY,
    KUBERNETES_GATEWAY_REPOSITORY,
    KUBERNETES_HTTP_ROUTE_REPOSITORY,
  ],
})
export class KubernetesModule {}
