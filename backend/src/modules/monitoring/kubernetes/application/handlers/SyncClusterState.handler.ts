import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Inject, Logger, NotFoundException } from "@nestjs/common";
import { v4 as uuidv4 } from "uuid";
import { SyncClusterStateCommand } from "../commands/SyncClusterState.command";
import { ClusterId, ClusterStatusEnum } from "../../domain/value-objects";
import {
  ClickHouseService,
  KubernetesMetricRecord,
  KubernetesPodLogRecord,
} from "@/shared/clickhouse/clickhouse.service";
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
  INodeRepository,
  INamespaceRepository,
  IPodRepository,
  IDeploymentRepository,
  IPersistentVolumeRepository,
  IPersistentVolumeClaimRepository,
  IClusterRepository,
  IWorkloadRepository,
  IKubernetesServiceRepository,
  IEventRepository,
  IKubernetesIngressRepository,
  IKubernetesGatewayRepository,
  IKubernetesHttpRouteRepository,
} from "../../domain/repositories";
import { KubernetesNode } from "../../domain/entities/KubernetesNode";
import { KubernetesNamespace } from "../../domain/entities/KubernetesNamespace";
import { KubernetesPod } from "../../domain/entities/KubernetesPod";
import { KubernetesDeployment } from "../../domain/entities/KubernetesDeployment";
import {
  KubernetesPersistentVolume,
  PVPhase,
  PVReclaimPolicy,
  PVAccessMode,
} from "../../domain/entities/KubernetesPersistentVolume";
import {
  KubernetesPersistentVolumeClaim,
  PVCPhase,
} from "../../domain/entities/KubernetesPersistentVolumeClaim";
import {
  KubernetesWorkload,
  WorkloadKind,
} from "../../domain/entities/KubernetesWorkload";
import { KubernetesService } from "../../domain/entities/KubernetesService";
import { KubernetesIngress } from "../../domain/entities/KubernetesIngress";
import { KubernetesGateway } from "../../domain/entities/KubernetesGateway";
import { KubernetesHttpRoute } from "../../domain/entities/KubernetesHttpRoute";
import {
  KubernetesEvent,
  K8sEventType,
} from "../../domain/entities/KubernetesEvent";
import {
  SyncNodeDto,
  SyncPodDto,
  SyncNamespaceNetworkStatsDto,
  SyncApiServerMetricsDto,
  SyncCoreDnsMetricsDto,
  SyncPVIOStatsDto,
} from "../../presentation/dto/SyncClusterState.dto";
import { TopologySnapshotIngestionService } from "../../topology/infrastructure/services/TopologySnapshotIngestionService";
import { clusterStateToSnapshotResources } from "../../topology/infrastructure/mappers/ClusterStateToSnapshot";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { KubernetesNetworkPolicyEntity } from "../../infrastructure/persistence/entities/KubernetesNetworkPolicy.entity";
import { KubernetesHelmReleaseEntity } from "../../infrastructure/persistence/entities/KubernetesHelmRelease.entity";
import { normalizeAgentEndpoint } from "../utils/agentEndpoint";

// ── helpers ──────────────────────────────────────────────────────────────────

/** Convert agent conditions map { "Ready": true } → domain conditions array */
function toConditionArray(
  conditions?: Record<string, boolean>,
): Record<string, unknown>[] {
  if (!conditions) return [];
  return Object.entries(conditions).map(([type, ok]) => ({
    type,
    status: ok ? "True" : "False",
  }));
}

/** Convert millicores int64 → Kubernetes capacity string e.g. "4000m" */
function milliCoresToString(mc?: number): string | undefined {
  return mc != null ? `${mc}m` : undefined;
}

/** Convert bytes int64 → Kubernetes memory string e.g. "8589934592" */
function bytesToString(bytes?: number): string | undefined {
  return bytes != null ? String(bytes) : undefined;
}

/** Format a Date to ClickHouse DateTime64(3) string */
function fmtTs(d: Date): string {
  return d.toISOString().replace("T", " ").replace("Z", "");
}

// ── handler ───────────────────────────────────────────────────────────────────

@CommandHandler(SyncClusterStateCommand)
export class SyncClusterStateHandler implements ICommandHandler<SyncClusterStateCommand> {
  private readonly logger = new Logger(SyncClusterStateHandler.name);

  constructor(
    @Inject(CLUSTER_REPOSITORY)
    private readonly clusterRepo: IClusterRepository,
    @Inject(NODE_REPOSITORY) private readonly nodeRepo: INodeRepository,
    @Inject(NAMESPACE_REPOSITORY)
    private readonly namespaceRepo: INamespaceRepository,
    @Inject(POD_REPOSITORY) private readonly podRepo: IPodRepository,
    @Inject(DEPLOYMENT_REPOSITORY)
    private readonly deploymentRepo: IDeploymentRepository,
    @Inject(PV_REPOSITORY) private readonly pvRepo: IPersistentVolumeRepository,
    @Inject(PVC_REPOSITORY)
    private readonly pvcRepo: IPersistentVolumeClaimRepository,
    @Inject(WORKLOAD_REPOSITORY)
    private readonly workloadRepo: IWorkloadRepository,
    @Inject(KUBERNETES_SERVICE_REPOSITORY)
    private readonly serviceRepo: IKubernetesServiceRepository,
    @Inject(EVENT_REPOSITORY) private readonly eventRepo: IEventRepository,
    @Inject(KUBERNETES_INGRESS_REPOSITORY)
    private readonly ingressRepo: IKubernetesIngressRepository,
    @Inject(KUBERNETES_GATEWAY_REPOSITORY)
    private readonly gatewayRepo: IKubernetesGatewayRepository,
    @Inject(KUBERNETES_HTTP_ROUTE_REPOSITORY)
    private readonly httpRouteRepo: IKubernetesHttpRouteRepository,
    private readonly clickhouse: ClickHouseService,
    private readonly topologyIngestion: TopologySnapshotIngestionService,
    @InjectRepository(KubernetesNetworkPolicyEntity)
    private readonly netpolRepo: Repository<KubernetesNetworkPolicyEntity>,
    @InjectRepository(KubernetesHelmReleaseEntity)
    private readonly helmRepo: Repository<KubernetesHelmReleaseEntity>,
  ) {}

  async execute(command: SyncClusterStateCommand): Promise<void> {
    const { clusterId, organizationId, workspaceId, tenantId, payload } =
      command;
    const now = new Date();

    // ── Phase 1: Validate cluster ─────────────────────────────────────────────
    const cluster = await this.clusterRepo.findById(
      ClusterId.fromString(clusterId),
    );
    if (!cluster) throw new NotFoundException(`Cluster ${clusterId} not found`);
    if (cluster.getOrganizationId() !== organizationId) {
      throw new NotFoundException(`Cluster ${clusterId} not found`);
    }

    const namespaceIdMap = new Map<string, string>(); // name → id
    const nodeIdMap = new Map<string, string>(); // name → id
    const savedNodes: SyncNodeDto[] = [];
    const savedPods: SyncPodDto[] = [];

    const syncNamespaces = async (): Promise<void> => {
      try {
        const incoming = payload.namespaces ?? [];
        const existing = await this.namespaceRepo.findByClusterId(clusterId);
        const existingMap = new Map(existing.map((n) => [n.getName(), n]));
        const toSave: KubernetesNamespace[] = [];

        for (const ns of incoming) {
          const ex = existingMap.get(ns.name);
          const resourceQuota = ns.resource_quota ?? undefined;
          if (ex) {
            toSave.push(
              KubernetesNamespace.reconstitute({
                id: ex.getId(),
                clusterId,
                name: ns.name,
                status: ns.phase,
                labels: ns.labels ?? {},
                annotations: ns.annotations ?? {},
                resourceQuota,
                limitRanges: ns.limit_ranges ?? [],
                createdAt: ex.getCreatedAt(),
                updatedAt: now,
              }),
            );
          } else {
            const id = uuidv4();
            toSave.push(
              KubernetesNamespace.create({
                id,
                clusterId,
                name: ns.name,
                status: ns.phase,
                labels: ns.labels ?? {},
                annotations: ns.annotations ?? {},
                resourceQuota,
                limitRanges: ns.limit_ranges ?? [],
              }),
            );
          }
        }

        if (toSave.length > 0) await this.namespaceRepo.saveMany(toSave);

        // Build name→id map from saved + existing
        for (const ns of toSave) namespaceIdMap.set(ns.getName(), ns.getId());
        for (const ns of existing) {
          if (!namespaceIdMap.has(ns.getName()))
            namespaceIdMap.set(ns.getName(), ns.getId());
        }

        // Remove stale namespaces no longer reported by agent
        const incomingNsNames = new Set(incoming.map((ns) => ns.name));
        const staleNamespaces = existing.filter(
          (ns) => !incomingNsNames.has(ns.getName()),
        );
        if (staleNamespaces.length > 0)
          await this.namespaceRepo.deleteMany(
            staleNamespaces.map((ns) => ns.getId()),
          );

        this.logger.debug(
          `Upserted ${toSave.length}, removed ${staleNamespaces.length} namespaces in cluster ${clusterId}`,
        );
      } catch (err) {
        this.logger.warn(
          `Namespace sync failed for cluster ${clusterId}: ${err}`,
        );
      }
    };

    const syncNodes = async (): Promise<void> => {
      try {
        const incoming = payload.nodes ?? [];
        const existing = await this.nodeRepo.findByClusterId(clusterId);
        const existingMap = new Map(existing.map((n) => [n.getName(), n]));
        const toSave: KubernetesNode[] = [];

        for (const node of incoming) {
          const ex = existingMap.get(node.name);
          if (ex) {
            toSave.push(
              KubernetesNode.reconstitute({
                id: ex.getId(),
                clusterId,
                name: node.name,
                status: node.status,
                roles: node.roles ?? [],
                kubernetesVersion: node.kubelet_version,
                osImage: node.os,
                containerRuntime: node.container_runtime,
                cpuCapacity: milliCoresToString(node.cpu_capacity),
                memoryCapacity: bytesToString(node.memory_capacity),
                podCapacity: node.pods_capacity,
                internalIp: node.internal_ip,
                labels: node.labels ?? {},
                annotations: node.annotations ?? {},
                conditions: toConditionArray(node.conditions),
                taints: node.taints ?? [],
                cpuAllocatable: milliCoresToString(node.cpu_allocatable),
                memoryAllocatable: bytesToString(node.memory_allocatable),
                externalIp: node.external_ip,
                architecture: node.architecture,
                images: node.images ?? [],
                addresses: node.addresses ?? [],
                systemInfo: node.system_info,
                createdAt: ex.getCreatedAt(),
                updatedAt: now,
              }),
            );
          } else {
            const id = uuidv4();
            toSave.push(
              KubernetesNode.create({
                id,
                clusterId,
                name: node.name,
                status: node.status,
                roles: node.roles ?? [],
                kubernetesVersion: node.kubelet_version,
                osImage: node.os,
                containerRuntime: node.container_runtime,
                cpuCapacity: milliCoresToString(node.cpu_capacity),
                memoryCapacity: bytesToString(node.memory_capacity),
                podCapacity: node.pods_capacity,
                internalIp: node.internal_ip,
                labels: node.labels ?? {},
                annotations: node.annotations ?? {},
                conditions: toConditionArray(node.conditions),
                taints: node.taints ?? [],
                cpuAllocatable: milliCoresToString(node.cpu_allocatable),
                memoryAllocatable: bytesToString(node.memory_allocatable),
                externalIp: node.external_ip,
                architecture: node.architecture,
                images: node.images ?? [],
                addresses: node.addresses ?? [],
                systemInfo: node.system_info,
              }),
            );
          }
        }

        if (toSave.length > 0) await this.nodeRepo.saveMany(toSave);
        for (const n of toSave) nodeIdMap.set(n.getName(), n.getId());
        for (const n of existing) {
          if (!nodeIdMap.has(n.getName()))
            nodeIdMap.set(n.getName(), n.getId());
        }
        savedNodes.push(...incoming);

        // Remove stale nodes no longer reported by agent
        const incomingNodeNames = new Set(incoming.map((n) => n.name));
        const staleNodes = existing.filter(
          (n) => !incomingNodeNames.has(n.getName()),
        );
        if (staleNodes.length > 0)
          await this.nodeRepo.deleteMany(staleNodes.map((n) => n.getId()));

        this.logger.debug(
          `Upserted ${toSave.length}, removed ${staleNodes.length} nodes in cluster ${clusterId}`,
        );
      } catch (err) {
        this.logger.warn(`Node sync failed for cluster ${clusterId}: ${err}`);
      }
    };

    const syncPods = async (): Promise<void> => {
      try {
        const incoming = payload.pods ?? [];
        const { pods: existing } = await this.podRepo.findAll(
          { clusterId },
          { page: 1, limit: 10000 },
        );
        const existingMap = new Map(
          existing.map((p) => [
            `${p.getNamespaceId() ?? ""}/${p.getName()}`,
            p,
          ]),
        );
        const toSave: KubernetesPod[] = [];

        for (const pod of incoming) {
          const namespaceId = namespaceIdMap.get(pod.namespace);
          const nodeId = pod.node ? nodeIdMap.get(pod.node) : undefined;
          const key = `${namespaceId ?? ""}/${pod.name}`;
          const ex = existingMap.get(key);

          const containers = (pod.containers ?? []).map((c) => ({
            name: c.name,
            image: c.image,
            ready: c.ready,
            restartCount: c.restart_count,
            state: c.status,
            cpuUsage: c.cpu_usage,
            memoryUsage: c.memory_usage,
            cpuRequest: c.cpu_request,
            cpuLimit: c.cpu_limit,
            memoryRequest: c.memory_request,
            memoryLimit: c.memory_limit,
          }));

          const startTime = pod.start_time
            ? new Date(pod.start_time)
            : undefined;
          if (ex) {
            toSave.push(
              KubernetesPod.reconstitute({
                id: ex.getId(),
                clusterId,
                namespaceId,
                nodeId,
                name: pod.name,
                phase: pod.phase,
                restartCount: pod.restart_count,
                startTime,
                ip: pod.ip,
                qosClass: pod.qos_class,
                containers,
                labels: pod.labels ?? {},
                annotations: pod.annotations ?? {},
                conditions: toConditionArray(pod.conditions),
                tolerations: pod.tolerations ?? [],
                volumes: pod.volumes ?? [],
                initContainers: (pod.init_containers ?? []).map((c) => ({
                  name: c.name,
                  image: c.image,
                  ready: c.ready,
                  restartCount: c.restart_count,
                  state: c.status,
                })),
                ownerKind: pod.owner_kind,
                ownerName: pod.owner_name,
                serviceAccount: pod.service_account_name,
                priority: pod.priority,
                priorityClass: pod.priority_class_name,
                dnsPolicy: pod.dns_policy,
                hostNetwork: pod.host_network ?? false,
                nodeSelector: pod.node_selector ?? {},
                createdAt: ex.getCreatedAt(),
                updatedAt: now,
              }),
            );
          } else {
            toSave.push(
              KubernetesPod.create({
                id: uuidv4(),
                clusterId,
                namespaceId,
                nodeId,
                name: pod.name,
                phase: pod.phase,
                restartCount: pod.restart_count,
                startTime,
                ip: pod.ip,
                qosClass: pod.qos_class,
                containers,
                labels: pod.labels ?? {},
                annotations: pod.annotations ?? {},
                conditions: toConditionArray(pod.conditions),
                tolerations: pod.tolerations ?? [],
                volumes: pod.volumes ?? [],
                initContainers: (pod.init_containers ?? []).map((c) => ({
                  name: c.name,
                  image: c.image,
                  ready: c.ready,
                  restartCount: c.restart_count,
                  state: c.status,
                })),
                ownerKind: pod.owner_kind,
                ownerName: pod.owner_name,
                serviceAccount: pod.service_account_name,
                priority: pod.priority,
                priorityClass: pod.priority_class_name,
                dnsPolicy: pod.dns_policy,
                hostNetwork: pod.host_network ?? false,
                nodeSelector: pod.node_selector ?? {},
              }),
            );
          }
        }

        if (toSave.length > 0) await this.podRepo.saveMany(toSave);
        savedPods.push(...incoming);

        // Remove stale pods no longer reported by agent
        const incomingPodKeys = new Set(
          incoming.map(
            (p) => `${namespaceIdMap.get(p.namespace) ?? ""}/${p.name}`,
          ),
        );
        const stalePods = existing.filter(
          (p) =>
            !incomingPodKeys.has(`${p.getNamespaceId() ?? ""}/${p.getName()}`),
        );
        if (stalePods.length > 0)
          await this.podRepo.deleteMany(stalePods.map((p) => p.getId()));

        this.logger.debug(
          `Upserted ${toSave.length}, removed ${stalePods.length} pods in cluster ${clusterId}`,
        );
      } catch (err) {
        this.logger.warn(`Pod sync failed for cluster ${clusterId}: ${err}`);
      }
    };

    const syncDeployments = async (): Promise<void> => {
      try {
        const incoming = payload.deployments ?? [];
        const { deployments: existing } = await this.deploymentRepo.findAll(
          { clusterId, organizationId },
          { page: 1, limit: 10000 },
        );
        const existingMap = new Map(
          existing.map((d) => [
            `${d.getNamespaceId() ?? ""}/${d.getName()}`,
            d,
          ]),
        );
        const toSave: KubernetesDeployment[] = [];

        for (const dep of incoming) {
          const namespaceId = namespaceIdMap.get(dep.namespace);
          if (!namespaceId) {
            this.logger.debug(
              `Deployment ${dep.name}: namespace "${dep.namespace}" not resolved yet, saving with null namespaceId`,
            );
          }
          const key = `${namespaceId ?? ""}/${dep.name}`;
          const ex = existingMap.get(key);

          const conditions = Object.entries(dep.conditions ?? {}).map(
            ([type, ok]) => ({
              type,
              status: (ok ? "True" : "False") as "True" | "False" | "Unknown",
            }),
          );

          const baseProps = {
            clusterId,
            namespaceId,
            organizationId,
            name: dep.name,
            replicas: dep.replicas,
            readyReplicas: dep.ready_replicas,
            availableReplicas: dep.available_replicas,
            unavailableReplicas: dep.unavailable_replicas,
            updatedReplicas: dep.updated_replicas,
            strategy: (dep.strategy as any) ?? {
              type: "RollingUpdate" as const,
            },
            containers: (dep.containers ?? []).map((c) => ({
              name: c.name,
              image: c.image,
              ports: [],
            })),
            labels: dep.labels ?? {},
            annotations: dep.annotations ?? {},
            selector: dep.selector ?? {},
            conditions,
            generation: dep.generation ?? 1,
            observedGeneration: dep.observed_generation,
            minReadySeconds: dep.min_ready_seconds ?? 0,
            revisionHistoryLimit: dep.revision_history_limit,
            progressDeadlineSeconds: dep.progress_deadline_seconds,
          };

          if (ex) {
            toSave.push(
              KubernetesDeployment.reconstitute({
                id: ex.getId(),
                uid: ex.getUid(),
                ...baseProps,
                createdAt: ex.getCreatedAt(),
                updatedAt: now,
              }),
            );
          } else {
            toSave.push(
              KubernetesDeployment.create({
                id: uuidv4(),
                uid: undefined,
                ...baseProps,
              }),
            );
          }
        }

        if (toSave.length > 0) await this.deploymentRepo.saveMany(toSave);

        // Remove stale deployments no longer reported by agent
        const incomingDepKeys = new Set(
          incoming.map(
            (d) => `${namespaceIdMap.get(d.namespace) ?? ""}/${d.name}`,
          ),
        );
        const staleDeps = existing.filter(
          (d) =>
            !incomingDepKeys.has(`${d.getNamespaceId() ?? ""}/${d.getName()}`),
        );
        if (staleDeps.length > 0)
          await this.deploymentRepo.deleteMany(staleDeps.map((d) => d.getId()));

        this.logger.debug(
          `Upserted ${toSave.length}, removed ${staleDeps.length} deployments in cluster ${clusterId}`,
        );
      } catch (err) {
        this.logger.warn(
          `Deployment sync failed for cluster ${clusterId}: ${err}`,
        );
      }
    };

    const syncPersistentVolumes = async (): Promise<void> => {
      try {
        const incoming = payload.pvs ?? [];
        const { pvs: existing } = await this.pvRepo.findAll(
          { clusterId, organizationId },
          { page: 1, limit: 10000 },
        );
        const existingMap = new Map(existing.map((pv) => [pv.getName(), pv]));
        const toSave: KubernetesPersistentVolume[] = [];

        for (const pv of incoming) {
          const ex = existingMap.get(pv.name);
          // Convert bytes → human-readable Gi string for frontend parseCapacity compatibility
          const capacityGi =
            pv.capacity > 0 ? Math.round(pv.capacity / 1024 ** 3) : 0;
          const capacity = {
            storage: capacityGi > 0 ? `${capacityGi}Gi` : `${pv.capacity}`,
          };
          const claimRef = pv.claim_ref
            ? {
                namespace: pv.claim_ref.namespace,
                name: pv.claim_ref.name,
                uid: "",
              }
            : undefined;

          if (ex) {
            toSave.push(
              KubernetesPersistentVolume.reconstitute({
                id: ex.getId(),
                clusterId,
                organizationId,
                name: pv.name,
                capacity,
                accessModes: (pv.access_modes ?? []) as PVAccessMode[],
                reclaimPolicy: (pv.reclaim_policy ||
                  "Retain") as PVReclaimPolicy,
                storageClassName: pv.storage_class,
                volumeMode: (pv.volume_mode || "Filesystem") as
                  | "Filesystem"
                  | "Block",
                phase: pv.phase as PVPhase,
                claimRef,
                labels: {},
                annotations: {},
                persistentVolumeSource: {},
                createdAt: ex.getCreatedAt(),
                updatedAt: now,
              }),
            );
          } else {
            toSave.push(
              KubernetesPersistentVolume.create({
                id: uuidv4(),
                clusterId,
                organizationId,
                name: pv.name,
                capacity,
                accessModes: (pv.access_modes ?? []) as PVAccessMode[],
                reclaimPolicy: (pv.reclaim_policy ||
                  "Retain") as PVReclaimPolicy,
                storageClassName: pv.storage_class,
                volumeMode: (pv.volume_mode || "Filesystem") as
                  | "Filesystem"
                  | "Block",
                phase: pv.phase as PVPhase,
                claimRef,
                labels: {},
                annotations: {},
                persistentVolumeSource: {},
              }),
            );
          }
        }

        if (toSave.length > 0) await this.pvRepo.saveMany(toSave);

        // Remove stale PVs no longer reported by agent
        const incomingPvNames = new Set(incoming.map((pv) => pv.name));
        const stalePvs = existing.filter(
          (pv) => !incomingPvNames.has(pv.getName()),
        );
        if (stalePvs.length > 0)
          await this.pvRepo.deleteMany(stalePvs.map((pv) => pv.getId()));

        this.logger.debug(
          `Upserted ${toSave.length}, removed ${stalePvs.length} PVs in cluster ${clusterId}`,
        );
      } catch (err) {
        this.logger.warn(`PV sync failed for cluster ${clusterId}: ${err}`);
      }
    };

    const syncPVCs = async (): Promise<void> => {
      try {
        const incoming = payload.pvcs ?? [];
        const { pvcs: existing } = await this.pvcRepo.findAll(
          { clusterId, organizationId },
          { page: 1, limit: 10000 },
        );
        const existingMap = new Map(
          existing.map((pvc) => [
            `${pvc.getNamespaceId()}/${pvc.getName()}`,
            pvc,
          ]),
        );
        const toSave: KubernetesPersistentVolumeClaim[] = [];

        for (const pvc of incoming) {
          const namespaceId = namespaceIdMap.get(pvc.namespace);
          if (!namespaceId) {
            this.logger.debug(
              `PVC ${pvc.name}: namespace "${pvc.namespace}" not resolved yet, saving with null namespaceId`,
            );
          }
          const key = `${namespaceId ?? ""}/${pvc.name}`;
          const ex = existingMap.get(key);

          // Convert bytes → Gi string for capacity
          const pvcCapacityGi =
            pvc.capacity > 0 ? Math.round(pvc.capacity / 1024 ** 3) : 0;
          const pvcCapacityStr =
            pvcCapacityGi > 0 ? `${pvcCapacityGi}Gi` : `${pvc.capacity}`;

          if (ex) {
            toSave.push(
              KubernetesPersistentVolumeClaim.reconstitute({
                id: ex.getId(),
                clusterId,
                namespaceId,
                organizationId,
                name: pvc.name,
                accessModes: (pvc.access_modes ?? []) as PVAccessMode[],
                storageClassName: pvc.storage_class,
                volumeName: pvc.volume_name,
                volumeMode: (pvc.volume_mode || "Filesystem") as
                  | "Filesystem"
                  | "Block",
                phase: pvc.phase as PVCPhase,
                resources: { requests: { storage: pvcCapacityStr } },
                labels: {},
                annotations: {},
                conditions: [],
                createdAt: ex.getCreatedAt(),
                updatedAt: now,
              }),
            );
          } else {
            toSave.push(
              KubernetesPersistentVolumeClaim.create({
                id: uuidv4(),
                clusterId,
                namespaceId,
                organizationId,
                name: pvc.name,
                accessModes: (pvc.access_modes ?? []) as PVAccessMode[],
                storageClassName: pvc.storage_class,
                volumeName: pvc.volume_name,
                volumeMode: (pvc.volume_mode || "Filesystem") as
                  | "Filesystem"
                  | "Block",
                phase: pvc.phase as PVCPhase,
                resources: { requests: { storage: pvcCapacityStr } },
                labels: {},
                annotations: {},
                conditions: [],
              }),
            );
          }
        }

        if (toSave.length > 0) await this.pvcRepo.saveMany(toSave);

        // Remove stale PVCs no longer reported by agent
        const incomingPvcKeys = new Set(
          incoming.map(
            (pvc) => `${namespaceIdMap.get(pvc.namespace) ?? ""}/${pvc.name}`,
          ),
        );
        const stalePvcs = existing.filter(
          (pvc) =>
            !incomingPvcKeys.has(
              `${pvc.getNamespaceId() ?? ""}/${pvc.getName()}`,
            ),
        );
        if (stalePvcs.length > 0)
          await this.pvcRepo.deleteMany(stalePvcs.map((pvc) => pvc.getId()));

        this.logger.debug(
          `Upserted ${toSave.length}, removed ${stalePvcs.length} PVCs in cluster ${clusterId}`,
        );
      } catch (err) {
        this.logger.warn(`PVC sync failed for cluster ${clusterId}: ${err}`);
      }
    };

    const syncClusterCounts = async (): Promise<void> => {
      try {
        const nodeCount = (payload.nodes ?? []).length;
        const podCount = (payload.pods ?? []).length;
        const nsCount = (payload.namespaces ?? []).length;
        const anyReady = (payload.nodes ?? []).some(
          (n) => n.status === "Ready",
        );

        cluster.updateCounts(nodeCount, podCount, nsCount);
        if (payload.agent_endpoint) {
          // A rejected value also clears any previously stored endpoint.
          let agentEndpoint = "";
          try {
            agentEndpoint = normalizeAgentEndpoint(payload.agent_endpoint);
          } catch (error) {
            this.logger.warn(
              `Ignoring agent_endpoint for cluster ${clusterId}: ${(error as Error).message}`,
            );
          }
          cluster.updateAgentEndpoint(agentEndpoint);
        }
        const newStatus = anyReady
          ? ClusterStatusEnum.CONNECTED
          : nodeCount === 0
            ? ClusterStatusEnum.UNKNOWN
            : ClusterStatusEnum.DISCONNECTED;
        cluster.updateStatus(newStatus);
        await this.clusterRepo.save(cluster);
        this.logger.debug(
          `Updated cluster ${clusterId} counts: nodes=${nodeCount} pods=${podCount} ns=${nsCount}`,
        );
      } catch (err) {
        this.logger.warn(
          `Cluster count update failed for ${clusterId}: ${err}`,
        );
      }
    };

    const syncClickHouseMetrics = async (): Promise<void> => {
      try {
        const ts = fmtTs(now);
        const orgId = organizationId;
        const wsId = workspaceId || "";
        const tnId = tenantId || "";
        const records: KubernetesMetricRecord[] = [];

        // ── Node-level metrics ───────────────────────────────────────────────────
        for (const node of savedNodes) {
          const nodeId = nodeIdMap.get(node.name);
          if (!nodeId) continue;
          const base = {
            timestamp: ts,
            cluster_id: clusterId,
            resource_type: "node",
            resource_name: node.name,
            namespace: "",
            labels: { node_id: nodeId },
            organization_id: orgId,
            workspace_id: wsId,
            tenant_id: tnId,
            ingestion_source: "sync_agent",
            ingestion_time: ts,
          };
          // Runtime usage (from metrics-server + Kubelet)
          if (node.cpu_usage != null)
            records.push({
              ...base,
              metric_name: "k8s.node.cpu.usage",
              value: node.cpu_usage,
            });
          if (node.memory_usage != null)
            records.push({
              ...base,
              metric_name: "k8s.node.memory.usage",
              value: node.memory_usage,
            });
          if (node.fs_used_bytes != null)
            records.push({
              ...base,
              metric_name: "k8s.node.filesystem.usage",
              value: node.fs_used_bytes,
            });
          if (node.fs_capacity_bytes != null)
            records.push({
              ...base,
              metric_name: "k8s.node.filesystem.capacity",
              value: node.fs_capacity_bytes,
            });
          // Network I/O combined (rx + tx) for aggregate graph rendering
          if (node.network_rx_bytes != null || node.network_tx_bytes != null) {
            records.push({
              ...base,
              metric_name: "k8s.node.network.io",
              value:
                (node.network_rx_bytes ?? 0) + (node.network_tx_bytes ?? 0),
            });
          }
          if (node.disk_read_bytes != null)
            records.push({
              ...base,
              metric_name: "k8s.node.disk.read_bytes",
              value: node.disk_read_bytes,
            });
          if (node.disk_write_bytes != null)
            records.push({
              ...base,
              metric_name: "k8s.node.disk.write_bytes",
              value: node.disk_write_bytes,
            });
          if (node.network_rx_bytes != null)
            records.push({
              ...base,
              metric_name: "k8s.node.network.rx_bytes",
              value: node.network_rx_bytes,
            });
          if (node.network_tx_bytes != null)
            records.push({
              ...base,
              metric_name: "k8s.node.network.tx_bytes",
              value: node.network_tx_bytes,
            });
          if (node.network_rx_drop != null)
            records.push({
              ...base,
              metric_name: "k8s.node.network.receive_drop_total",
              value: node.network_rx_drop,
            });
          // Node capacity + status (from K8s API)
          records.push({
            ...base,
            metric_name: "k8s.node.status",
            value: node.status === "Ready" ? 1 : 0,
          });
          if (node.cpu_capacity != null)
            records.push({
              ...base,
              metric_name: "k8s.node.cpu.capacity",
              value: node.cpu_capacity / 1000,
            }); // millicores → cores
          if (node.memory_capacity != null)
            records.push({
              ...base,
              metric_name: "k8s.node.memory.capacity",
              value: node.memory_capacity,
            });
          if (node.pods_capacity != null)
            records.push({
              ...base,
              metric_name: "k8s.node.pods.capacity",
              value: node.pods_capacity,
            });
          if (node.pods_count != null)
            records.push({
              ...base,
              metric_name: "k8s.node.pods.count",
              value: node.pods_count,
            });

          // Node condition metrics (time-series for graphs K8S10030-K8S10033)
          if (node.conditions) {
            const conditionMetrics = [
              { name: "k8s.node.condition.disk_pressure", key: "DiskPressure" },
              {
                name: "k8s.node.condition.memory_pressure",
                key: "MemoryPressure",
              },
              { name: "k8s.node.condition.pid_pressure", key: "PIDPressure" },
              {
                name: "k8s.node.condition.network_unavailable",
                key: "NetworkUnavailable",
              },
            ];
            for (const cm of conditionMetrics) {
              const val = node.conditions[cm.key];
              if (val !== undefined) {
                records.push({
                  ...base,
                  metric_name: cm.name,
                  value: val ? 1 : 0,
                });
              }
            }
          }
        }

        // ── Pod-level metrics ────────────────────────────────────────────────────
        const phaseValues: Record<string, number> = {
          Running: 1,
          Succeeded: 2,
          Pending: 3,
          Failed: 4,
          Unknown: 5,
        };
        const podCountByNsPhase: Record<string, Record<string, number>> = {};

        for (const pod of savedPods) {
          const podMeta = {
            timestamp: ts,
            cluster_id: clusterId,
            resource_type: "pod",
            resource_name: pod.name,
            namespace: pod.namespace,
            organization_id: orgId,
            workspace_id: wsId,
            tenant_id: tnId,
            ingestion_source: "sync_agent",
            ingestion_time: ts,
          };
          // Pod-level aggregate metrics
          records.push({
            ...podMeta,
            metric_name: "k8s.pod.restart_count",
            value: pod.restart_count ?? 0,
            labels: {},
          });
          records.push({
            ...podMeta,
            metric_name: "k8s.pod.phase",
            value: phaseValues[pod.phase] ?? 5,
            labels: { phase: pod.phase },
          });
          if (pod.qos_class)
            records.push({
              ...podMeta,
              metric_name: "k8s.pod.qos_class",
              value: 1,
              labels: { qos_class: pod.qos_class },
            });
          records.push({
            ...podMeta,
            metric_name: "k8s.pod.status_reason",
            value: 1,
            labels: {
              reason:
                (pod as any).status_reason || (pod as any).reason || "Running",
            },
          });

          // Aggregate pod counts by namespace + phase (written below)
          const nsKey = pod.namespace;
          if (!podCountByNsPhase[nsKey]) podCountByNsPhase[nsKey] = {};
          podCountByNsPhase[nsKey][pod.phase] =
            (podCountByNsPhase[nsKey][pod.phase] ?? 0) + 1;

          // Per-container metrics
          for (const container of pod.containers ?? []) {
            const cBase = { ...podMeta, labels: { container: container.name } };
            if (container.cpu_usage != null)
              records.push({
                ...cBase,
                metric_name: "k8s.pod.container.cpu_usage",
                value: container.cpu_usage,
              });
            if (container.memory_usage != null)
              records.push({
                ...cBase,
                metric_name: "k8s.pod.container.memory_usage",
                value: container.memory_usage,
              });
            if (container.cpu_request != null)
              records.push({
                ...cBase,
                metric_name: "k8s.pod.container.cpu_request",
                value: container.cpu_request / 1000,
              }); // millicores → cores
            if (container.cpu_limit != null)
              records.push({
                ...cBase,
                metric_name: "k8s.pod.container.cpu_limit",
                value: container.cpu_limit / 1000,
              });
            if (container.memory_request != null)
              records.push({
                ...cBase,
                metric_name: "k8s.pod.container.memory_request",
                value: container.memory_request,
              });
            if (container.memory_limit != null)
              records.push({
                ...cBase,
                metric_name: "k8s.pod.container.memory_limit",
                value: container.memory_limit,
              });
            if (container.cpu_throttled != null)
              records.push({
                ...cBase,
                metric_name: "k8s.pod.container.cpu_throttled",
                value: container.cpu_throttled,
              });
            // Agent sends memory_working_set_bytes; DTO has memory_working_set — accept both
            const memWs =
              container.memory_working_set ??
              container.memory_working_set_bytes;
            if (memWs != null)
              records.push({
                ...cBase,
                metric_name: "k8s.pod.container.memory_working_set",
                value: memWs,
              });
            if (container.oom_killed)
              records.push({
                ...cBase,
                metric_name: "k8s.pod.container.oom_killed",
                value: container.oom_kill_count ?? 1,
              });
            records.push({
              ...podMeta,
              metric_name: "k8s.pod.container.status",
              value: 1,
              labels: {
                container: container.name,
                status: container.status || "running",
              },
            });
          }

          // Pod-level ephemeral storage metrics
          if (pod.ephemeral_storage_used != null)
            records.push({
              ...podMeta,
              metric_name: "k8s.pod.ephemeral_storage.used",
              value: pod.ephemeral_storage_used,
              labels: {},
            });
          if (pod.ephemeral_storage_capacity != null)
            records.push({
              ...podMeta,
              metric_name: "k8s.pod.ephemeral_storage.capacity",
              value: pod.ephemeral_storage_capacity,
              labels: {},
            });
        }

        // Pod count aggregates per namespace + phase
        for (const [ns, phases] of Object.entries(podCountByNsPhase)) {
          for (const [phase, count] of Object.entries(phases)) {
            records.push({
              timestamp: ts,
              cluster_id: clusterId,
              resource_type: "namespace",
              resource_name: ns,
              namespace: ns,
              metric_name: "k8s.pod.count",
              value: count,
              labels: { phase },
              organization_id: orgId,
              workspace_id: wsId,
              tenant_id: tnId,
              ingestion_source: "sync_agent",
              ingestion_time: ts,
            });
          }
        }

        // ── Namespace phase metrics ──────────────────────────────────────────────
        for (const ns of payload.namespaces ?? []) {
          records.push({
            timestamp: ts,
            cluster_id: clusterId,
            resource_type: "namespace",
            resource_name: ns.name,
            namespace: ns.name,
            metric_name: "k8s.namespace.phase",
            value: 1,
            labels: { phase: ns.phase || "Active" },
            organization_id: orgId,
            workspace_id: wsId,
            tenant_id: tnId,
            ingestion_source: "sync_agent",
            ingestion_time: ts,
          });
        }

        // ── Deployment metrics ───────────────────────────────────────────────────
        for (const dep of payload.deployments ?? []) {
          const depBase = {
            timestamp: ts,
            cluster_id: clusterId,
            resource_type: "deployment",
            resource_name: dep.name,
            namespace: dep.namespace,
            labels: {},
            organization_id: orgId,
            workspace_id: wsId,
            tenant_id: tnId,
            ingestion_source: "sync_agent",
            ingestion_time: ts,
          };
          records.push({
            ...depBase,
            metric_name: "k8s.deployment.replicas.desired",
            value: dep.replicas ?? 0,
          });
          records.push({
            ...depBase,
            metric_name: "k8s.deployment.replicas.ready",
            value: dep.ready_replicas ?? 0,
          });
          records.push({
            ...depBase,
            metric_name: "k8s.deployment.replicas.available",
            value: dep.available_replicas ?? 0,
          });
          records.push({
            ...depBase,
            metric_name: "k8s.deployment.replicas.unavailable",
            value: dep.unavailable_replicas ?? 0,
          });
          records.push({
            ...depBase,
            metric_name: "k8s.deployment.replicas.updated",
            value: dep.updated_replicas ?? 0,
          });
        }

        // ── PV / PVC capacity metrics ────────────────────────────────────────────
        for (const pv of payload.pvs ?? []) {
          records.push({
            timestamp: ts,
            cluster_id: clusterId,
            resource_type: "pv",
            resource_name: pv.name,
            namespace: "",
            metric_name: "k8s.pv.capacity_bytes",
            value: pv.capacity ?? 0,
            labels: {
              storage_class: pv.storage_class ?? "",
              phase: pv.phase ?? "",
            },
            organization_id: orgId,
            workspace_id: wsId,
            tenant_id: tnId,
          });
        }
        for (const pvc of payload.pvcs ?? []) {
          records.push({
            timestamp: ts,
            cluster_id: clusterId,
            resource_type: "pvc",
            resource_name: pvc.name,
            namespace: pvc.namespace,
            metric_name: "k8s.pvc.capacity_bytes",
            value: pvc.capacity ?? 0,
            labels: {
              storage_class: pvc.storage_class ?? "",
              phase: pvc.phase ?? "",
            },
            organization_id: orgId,
            workspace_id: wsId,
            tenant_id: tnId,
          });
        }

        // ── Workload metrics (StatefulSet, DaemonSet, ReplicaSet, Job, CronJob) ──
        for (const w of payload.statefulsets ?? []) {
          const wBase = {
            timestamp: ts,
            cluster_id: clusterId,
            resource_type: "statefulset",
            resource_name: w.name,
            namespace: w.namespace,
            labels: {},
            organization_id: orgId,
            workspace_id: wsId,
            tenant_id: tnId,
          };
          records.push({
            ...wBase,
            metric_name: "k8s.statefulset.replicas",
            value: w.desired ?? 0,
          });
          records.push({
            ...wBase,
            metric_name: "k8s.statefulset.replicas.ready",
            value: w.ready ?? 0,
          });
        }
        for (const w of payload.daemonsets ?? []) {
          const wBase = {
            timestamp: ts,
            cluster_id: clusterId,
            resource_type: "daemonset",
            resource_name: w.name,
            namespace: w.namespace,
            labels: {},
            organization_id: orgId,
            workspace_id: wsId,
            tenant_id: tnId,
          };
          records.push({
            ...wBase,
            metric_name: "k8s.daemonset.desired",
            value: w.desired ?? 0,
          });
          records.push({
            ...wBase,
            metric_name: "k8s.daemonset.current",
            value: w.current ?? 0,
          });
          records.push({
            ...wBase,
            metric_name: "k8s.daemonset.ready",
            value: w.ready ?? 0,
          });
        }
        for (const w of payload.replicasets ?? []) {
          const wBase = {
            timestamp: ts,
            cluster_id: clusterId,
            resource_type: "replicaset",
            resource_name: w.name,
            namespace: w.namespace,
            labels: {},
            organization_id: orgId,
            workspace_id: wsId,
            tenant_id: tnId,
          };
          records.push({
            ...wBase,
            metric_name: "k8s.replicaset.replicas",
            value: w.desired ?? 0,
          });
          records.push({
            ...wBase,
            metric_name: "k8s.replicaset.replicas.ready",
            value: w.ready ?? 0,
          });
        }
        for (const w of payload.jobs ?? []) {
          const wBase = {
            timestamp: ts,
            cluster_id: clusterId,
            resource_type: "job",
            resource_name: w.name,
            namespace: w.namespace,
            labels: {},
            organization_id: orgId,
            workspace_id: wsId,
            tenant_id: tnId,
          };
          records.push({
            ...wBase,
            metric_name: "k8s.job.active",
            value: w.active ?? 0,
          });
          records.push({
            ...wBase,
            metric_name: "k8s.job.succeeded",
            value: w.succeeded ?? 0,
          });
          records.push({
            ...wBase,
            metric_name: "k8s.job.failed",
            value: w.failed ?? 0,
          });
        }
        for (const w of payload.cronjobs ?? []) {
          const wBase = {
            timestamp: ts,
            cluster_id: clusterId,
            resource_type: "cronjob",
            resource_name: w.name,
            namespace: w.namespace,
            labels: {},
            organization_id: orgId,
            workspace_id: wsId,
            tenant_id: tnId,
          };
          records.push({
            ...wBase,
            metric_name: "k8s.cronjob.active",
            value: w.active ?? 0,
          });
        }

        // ── Event metrics (count by namespace + type) ────────────────────────────
        const eventCountMap: Record<string, Record<string, number>> = {};
        for (const ev of payload.events ?? []) {
          const ns = ev.namespace ?? "";
          if (!eventCountMap[ns]) eventCountMap[ns] = {};
          eventCountMap[ns][ev.type] =
            (eventCountMap[ns][ev.type] ?? 0) + ev.count;
        }
        for (const [ns, types] of Object.entries(eventCountMap)) {
          for (const [type, count] of Object.entries(types)) {
            records.push({
              timestamp: ts,
              cluster_id: clusterId,
              resource_type: "event",
              resource_name: ns || "cluster",
              namespace: ns,
              metric_name: "k8s.event.count",
              value: count,
              labels: { type },
              organization_id: orgId,
              workspace_id: wsId,
              tenant_id: tnId,
            });
          }
        }

        // ── Namespace network stats (from Kubelet summary via agent) ─────────────
        for (const ns of (payload as any).network_stats ?? []) {
          const nsStats = ns as SyncNamespaceNetworkStatsDto;
          const nsBase = {
            timestamp: ts,
            cluster_id: clusterId,
            resource_type: "namespace",
            resource_name: nsStats.namespace,
            namespace: nsStats.namespace,
            labels: {},
            organization_id: orgId,
            workspace_id: wsId,
            tenant_id: tnId,
          };
          records.push({
            ...nsBase,
            metric_name: "k8s.namespace.network.rx_bytes",
            value: nsStats.rx_bytes,
          });
          records.push({
            ...nsBase,
            metric_name: "k8s.namespace.network.tx_bytes",
            value: nsStats.tx_bytes,
          });
          records.push({
            ...nsBase,
            metric_name: "k8s.namespace.network.io",
            value: nsStats.rx_bytes + nsStats.tx_bytes,
          });
        }

        // ── API Server metrics ──────────────────────────────────────────────
        if (payload.apiserver_metrics) {
          const api = payload.apiserver_metrics;
          const apiBase: KubernetesMetricRecord = {
            timestamp: ts,
            cluster_id: clusterId,
            resource_type: "apiserver",
            resource_name: "apiserver",
            namespace: "kube-system",
            labels: {},
            organization_id: orgId,
            workspace_id: wsId,
            tenant_id: tnId,
            ingestion_source: "sync_agent",
            ingestion_time: ts,
            metric_name: "",
            value: 0,
          };

          if (api.health_status != null)
            records.push({
              ...apiBase,
              metric_name: "k8s.apiserver.health",
              value: api.health_status,
            });

          if (api.instances) {
            for (const inst of api.instances) {
              const instBase = { ...apiBase, resource_name: inst.instance };
              if (inst.requests_per_sec != null)
                records.push({
                  ...instBase,
                  metric_name: "k8s.apiserver.requests_per_sec",
                  value: inst.requests_per_sec,
                });
              if (inst.avg_latency_ms != null)
                records.push({
                  ...instBase,
                  metric_name: "k8s.apiserver.latency_ms",
                  value: inst.avg_latency_ms,
                });
              if (inst.error_rate_percent != null)
                records.push({
                  ...instBase,
                  metric_name: "k8s.apiserver.error_rate",
                  value: inst.error_rate_percent,
                });
              if (inst.cpu_usage != null)
                records.push({
                  ...instBase,
                  metric_name: "k8s.apiserver.cpu_usage",
                  value: inst.cpu_usage,
                });
              if (inst.memory_usage != null)
                records.push({
                  ...instBase,
                  metric_name: "k8s.apiserver.memory_usage",
                  value: inst.memory_usage,
                });
              if (inst.work_queue_depth != null)
                records.push({
                  ...instBase,
                  metric_name: "k8s.apiserver.work_queue_depth",
                  value: inst.work_queue_depth,
                });
            }
          }

          if (api.requests_by_code) {
            for (const [code, count] of Object.entries(api.requests_by_code)) {
              records.push({
                ...apiBase,
                metric_name: "k8s.apiserver.requests_by_code",
                value: count,
                labels: { code },
              });
            }
          }
          if (api.requests_by_verb) {
            for (const [verb, count] of Object.entries(api.requests_by_verb)) {
              records.push({
                ...apiBase,
                metric_name: "k8s.apiserver.requests_by_verb",
                value: count,
                labels: { verb },
              });
            }
          }
        }

        // ── CoreDNS metrics ──────────────────────────────────────────────────
        if (payload.coredns_metrics) {
          const dns = payload.coredns_metrics;
          const dnsBase: KubernetesMetricRecord = {
            timestamp: ts,
            cluster_id: clusterId,
            resource_type: "coredns",
            resource_name: "coredns",
            namespace: "kube-system",
            labels: {},
            organization_id: orgId,
            workspace_id: wsId,
            tenant_id: tnId,
            ingestion_source: "sync_agent",
            ingestion_time: ts,
            metric_name: "",
            value: 0,
          };

          if (dns.health_status != null)
            records.push({
              ...dnsBase,
              metric_name: "k8s.coredns.health",
              value: dns.health_status,
            });
          if (dns.requests_per_sec != null)
            records.push({
              ...dnsBase,
              metric_name: "k8s.coredns.requests_per_sec",
              value: dns.requests_per_sec,
            });
          if (dns.cache_hit_rate_percent != null)
            records.push({
              ...dnsBase,
              metric_name: "k8s.coredns.cache_hit_rate",
              value: dns.cache_hit_rate_percent,
            });
          if (dns.avg_duration_ms != null)
            records.push({
              ...dnsBase,
              metric_name: "k8s.coredns.duration_ms",
              value: dns.avg_duration_ms,
            });
          if (dns.upstream_requests_per_sec != null)
            records.push({
              ...dnsBase,
              metric_name: "k8s.coredns.upstream_requests_per_sec",
              value: dns.upstream_requests_per_sec,
            });
          if (dns.error_rate != null)
            records.push({
              ...dnsBase,
              metric_name: "k8s.coredns.error_rate",
              value: dns.error_rate,
            });
          if (dns.cpu_usage != null)
            records.push({
              ...dnsBase,
              metric_name: "k8s.coredns.cpu_usage",
              value: dns.cpu_usage,
            });
          if (dns.memory_usage != null)
            records.push({
              ...dnsBase,
              metric_name: "k8s.coredns.memory_usage",
              value: dns.memory_usage,
            });
          if (dns.pod_count != null)
            records.push({
              ...dnsBase,
              metric_name: "k8s.coredns.pod_count",
              value: dns.pod_count,
            });

          if (dns.requests_by_rcode) {
            for (const [rcode, count] of Object.entries(
              dns.requests_by_rcode,
            )) {
              records.push({
                ...dnsBase,
                metric_name: "k8s.coredns.requests_by_rcode",
                value: count,
                labels: { rcode },
              });
            }
          }
        }

        // ── PV I/O Stats ─────────────────────────────────────────────────────
        if (payload.pv_io_stats) {
          for (const pvio of payload.pv_io_stats) {
            const pvBase: KubernetesMetricRecord = {
              timestamp: ts,
              cluster_id: clusterId,
              resource_type: "pv",
              resource_name: pvio.pv_name,
              namespace: pvio.namespace ?? "",
              labels: {},
              organization_id: orgId,
              workspace_id: wsId,
              tenant_id: tnId,
              ingestion_source: "sync_agent",
              ingestion_time: ts,
              metric_name: "",
              value: 0,
            };
            if (pvio.used_bytes != null)
              records.push({
                ...pvBase,
                metric_name: "k8s.pv.used_bytes",
                value: pvio.used_bytes,
              });
            if (pvio.iops_read != null)
              records.push({
                ...pvBase,
                metric_name: "k8s.pv.iops_read",
                value: pvio.iops_read,
              });
            if (pvio.iops_write != null)
              records.push({
                ...pvBase,
                metric_name: "k8s.pv.iops_write",
                value: pvio.iops_write,
              });
            if (pvio.throughput_read != null)
              records.push({
                ...pvBase,
                metric_name: "k8s.pv.throughput_read",
                value: pvio.throughput_read,
              });
            if (pvio.throughput_write != null)
              records.push({
                ...pvBase,
                metric_name: "k8s.pv.throughput_write",
                value: pvio.throughput_write,
              });
            if (pvio.available_bytes != null)
              records.push({
                ...pvBase,
                metric_name: "k8s.pv.available_bytes",
                value: pvio.available_bytes,
              });
            if (pvio.inodes_used != null)
              records.push({
                ...pvBase,
                metric_name: "k8s.pv.inodes_used",
                value: pvio.inodes_used,
              });
            if (pvio.inodes != null)
              records.push({
                ...pvBase,
                metric_name: "k8s.pv.inodes",
                value: pvio.inodes,
              });
          }
        }

        // ── Service count per namespace ───────────────────────────────────────────
        const svcCountByNs: Record<string, number> = {};
        for (const svc of payload.services ?? []) {
          svcCountByNs[svc.namespace] = (svcCountByNs[svc.namespace] ?? 0) + 1;
        }
        for (const [ns, count] of Object.entries(svcCountByNs)) {
          records.push({
            timestamp: ts,
            cluster_id: clusterId,
            resource_type: "namespace",
            resource_name: ns,
            namespace: ns,
            metric_name: "k8s.service.count",
            value: count,
            labels: {},
            organization_id: orgId,
            workspace_id: wsId,
            tenant_id: tnId,
            ingestion_source: "sync_agent",
            ingestion_time: ts,
          });
        }

        // ── Ingress count per namespace ──────────────────────────────────────────
        const ingCountByNs: Record<string, number> = {};
        for (const ing of payload.ingresses ?? []) {
          const ns = ing.namespace ?? "";
          ingCountByNs[ns] = (ingCountByNs[ns] ?? 0) + 1;
        }
        for (const [ns, count] of Object.entries(ingCountByNs)) {
          records.push({
            timestamp: ts,
            cluster_id: clusterId,
            resource_type: "namespace",
            resource_name: ns,
            namespace: ns,
            metric_name: "k8s.ingress.count",
            value: count,
            labels: {},
            organization_id: orgId,
            workspace_id: wsId,
            tenant_id: tnId,
            ingestion_source: "sync_agent",
            ingestion_time: ts,
          });
        }

        // ── HPA metrics ────────────────────────────────────────────────────────
        for (const hpa of payload.hpas ?? []) {
          const hpaBase: KubernetesMetricRecord = {
            timestamp: ts,
            cluster_id: clusterId,
            resource_type: "hpa",
            resource_name: hpa.name,
            namespace: hpa.namespace ?? "",
            metric_name: "",
            value: 0,
            labels: {
              target_kind: hpa.scale_target_kind ?? "",
              target_name: hpa.scale_target_name ?? "",
            },
            organization_id: orgId,
            workspace_id: wsId,
            tenant_id: tnId,
            ingestion_source: "sync_agent",
            ingestion_time: ts,
          };
          records.push(
            {
              ...hpaBase,
              metric_name: "k8s.hpa.replicas.current",
              value: hpa.current_replicas ?? 0,
            },
            {
              ...hpaBase,
              metric_name: "k8s.hpa.replicas.desired",
              value: hpa.desired_replicas ?? 0,
            },
            {
              ...hpaBase,
              metric_name: "k8s.hpa.replicas.min",
              value: hpa.min_replicas ?? 1,
            },
            {
              ...hpaBase,
              metric_name: "k8s.hpa.replicas.max",
              value: hpa.max_replicas ?? 0,
            },
          );
          // HPA conditions (AbleToScale, ScalingActive, ScalingLimited)
          if (hpa.conditions) {
            for (const [condType, condVal] of Object.entries(hpa.conditions)) {
              records.push({
                ...hpaBase,
                metric_name: "k8s.hpa.condition",
                value: condVal ? 1 : 0,
                labels: { ...hpaBase.labels, condition: condType },
              });
            }
          }
        }

        // ── PDB metrics ────────────────────────────────────────────────────────
        for (const pdb of payload.pdbs ?? []) {
          const pdbBase: KubernetesMetricRecord = {
            timestamp: ts,
            cluster_id: clusterId,
            resource_type: "pdb",
            resource_name: pdb.name,
            namespace: pdb.namespace ?? "",
            metric_name: "",
            value: 0,
            labels: {},
            organization_id: orgId,
            workspace_id: wsId,
            tenant_id: tnId,
            ingestion_source: "sync_agent",
            ingestion_time: ts,
          };
          records.push(
            {
              ...pdbBase,
              metric_name: "k8s.pdb.disruptions_allowed",
              value: pdb.disruptions_allowed ?? 0,
            },
            {
              ...pdbBase,
              metric_name: "k8s.pdb.pods.current_healthy",
              value: pdb.current_healthy ?? 0,
            },
            {
              ...pdbBase,
              metric_name: "k8s.pdb.pods.desired_healthy",
              value: pdb.desired_healthy ?? 0,
            },
            {
              ...pdbBase,
              metric_name: "k8s.pdb.pods.expected",
              value: pdb.expected_pods ?? 0,
            },
          );
        }

        // ── Namespace-level gauge metrics (pods & deployments per namespace) ────
        const nsBase = {
          timestamp: ts,
          cluster_id: clusterId,
          resource_type: "namespace" as const,
          organization_id: orgId,
          workspace_id: wsId,
          tenant_id: tnId,
          ingestion_source: "sync_agent",
          ingestion_time: ts,
        };

        // Pod count per namespace
        const nsPodCounts: Record<string, number> = {};
        for (const pod of payload.pods ?? []) {
          if (pod.namespace) {
            nsPodCounts[pod.namespace] = (nsPodCounts[pod.namespace] ?? 0) + 1;
          }
        }
        for (const [ns, count] of Object.entries(nsPodCounts)) {
          records.push({
            ...nsBase,
            resource_name: ns,
            namespace: ns,
            metric_name: "k8s.namespace.pod.count",
            value: count,
            labels: {},
          });
        }

        // Deployment count per namespace
        const nsDeployCounts: Record<string, number> = {};
        for (const dep of payload.deployments ?? []) {
          if (dep.namespace) {
            nsDeployCounts[dep.namespace] =
              (nsDeployCounts[dep.namespace] ?? 0) + 1;
          }
        }
        for (const [ns, count] of Object.entries(nsDeployCounts)) {
          records.push({
            ...nsBase,
            resource_name: ns,
            namespace: ns,
            metric_name: "k8s.namespace.deployment.count",
            value: count,
            labels: {},
          });
        }

        if (records.length > 0) {
          await this.clickhouse.insertKubernetesMetrics(records);
          this.logger.debug(
            `Inserted ${records.length} K8s metric records for cluster ${clusterId}`,
          );
        }
      } catch (err) {
        this.logger.warn(
          `ClickHouse K8s metrics insert failed for cluster ${clusterId}: ${err}`,
        );
      }
    };

    const syncWorkloads = async (): Promise<void> => {
      try {
        // Collect all workloads from the 5 separate arrays
        const allIncoming = [
          ...(payload.statefulsets ?? []).map((w) => ({
            ...w,
            kind: "StatefulSet" as WorkloadKind,
          })),
          ...(payload.daemonsets ?? []).map((w) => ({
            ...w,
            kind: "DaemonSet" as WorkloadKind,
          })),
          ...(payload.replicasets ?? []).map((w) => ({
            ...w,
            kind: "ReplicaSet" as WorkloadKind,
          })),
          ...(payload.jobs ?? []).map((w) => ({
            ...w,
            kind: "Job" as WorkloadKind,
          })),
          ...(payload.cronjobs ?? []).map((w) => ({
            ...w,
            kind: "CronJob" as WorkloadKind,
          })),
        ];

        if (allIncoming.length > 0) {
          const existing = await this.workloadRepo.findByClusterId(clusterId);
          const existingMap = new Map(
            existing.map((w) => [
              `${w.getKind()}/${w.getNamespaceId() ?? ""}/${w.getName()}`,
              w,
            ]),
          );
          const toSave: KubernetesWorkload[] = [];

          for (const w of allIncoming) {
            const namespaceId = namespaceIdMap.get(w.namespace);
            const key = `${w.kind}/${namespaceId ?? ""}/${w.name}`;
            const ex = existingMap.get(key);

            if (ex) {
              toSave.push(
                KubernetesWorkload.reconstitute({
                  id: ex.getId(),
                  clusterId,
                  namespaceId,
                  organizationId,
                  name: w.name,
                  kind: w.kind,
                  namespace: w.namespace,
                  desired: w.desired,
                  current: w.current,
                  ready: w.ready,
                  succeeded: w.succeeded ?? 0,
                  failed: w.failed ?? 0,
                  active: w.active ?? 0,
                  labels: {},
                  annotations: {},
                  createdAt: ex.getCreatedAt(),
                  updatedAt: now,
                }),
              );
            } else {
              toSave.push(
                KubernetesWorkload.create({
                  id: uuidv4(),
                  clusterId,
                  namespaceId,
                  organizationId,
                  name: w.name,
                  kind: w.kind,
                  namespace: w.namespace,
                  desired: w.desired,
                  current: w.current,
                  ready: w.ready,
                  succeeded: w.succeeded ?? 0,
                  failed: w.failed ?? 0,
                  active: w.active ?? 0,
                  labels: {},
                  annotations: {},
                }),
              );
            }
          }

          if (toSave.length > 0) await this.workloadRepo.saveMany(toSave);

          // Remove stale workloads no longer reported by agent
          const incomingWlKeys = new Set(
            allIncoming.map(
              (w) =>
                `${w.kind}/${namespaceIdMap.get(w.namespace) ?? ""}/${w.name}`,
            ),
          );
          const staleWorkloads = existing.filter(
            (w) =>
              !incomingWlKeys.has(
                `${w.getKind()}/${w.getNamespaceId() ?? ""}/${w.getName()}`,
              ),
          );
          if (staleWorkloads.length > 0)
            await this.workloadRepo.deleteMany(
              staleWorkloads.map((w) => w.getId()),
            );

          this.logger.debug(
            `Upserted ${toSave.length}, removed ${staleWorkloads.length} workloads in cluster ${clusterId}`,
          );
        }
      } catch (err) {
        this.logger.warn(
          `Workload sync failed for cluster ${clusterId}: ${err}`,
        );
      }
    };

    const syncServices = async (): Promise<void> => {
      try {
        const incoming = payload.services ?? [];
        if (incoming.length > 0) {
          const existing = await this.serviceRepo.findByClusterId(clusterId);
          const existingMap = new Map(
            existing.map((s) => [
              `${s.getNamespaceId() ?? ""}/${s.getName()}`,
              s,
            ]),
          );
          const toSave: KubernetesService[] = [];

          for (const svc of incoming) {
            const namespaceId = namespaceIdMap.get(svc.namespace);
            const key = `${namespaceId ?? ""}/${svc.name}`;
            const ex = existingMap.get(key);

            const svcPorts = (svc.ports ?? []).map((p: any) => ({
              name: p.name ?? "",
              protocol: p.protocol ?? "TCP",
              port: p.port ?? 0,
              targetPort: p.target_port ?? String(p.port ?? 0),
              nodePort: p.node_port ?? undefined,
            }));

            const svcProps = {
              clusterId,
              namespaceId,
              organizationId,
              name: svc.name,
              namespace: svc.namespace,
              type: svc.type,
              clusterIP: svc.cluster_ip,
              externalIPs: svc.external_ips ?? [],
              ports: svcPorts,
              selector: svc.selector ?? {},
              endpointCount: svc.endpoint_count,
              labels: svc.labels ?? {},
              annotations: svc.annotations ?? {},
              sessionAffinity: svc.session_affinity,
              externalTrafficPolicy: svc.external_traffic_policy,
              healthCheckNodePort: svc.health_check_node_port,
            };

            if (ex) {
              toSave.push(
                KubernetesService.reconstitute({
                  id: ex.getId(),
                  ...svcProps,
                  createdAt: ex.getCreatedAt(),
                  updatedAt: now,
                }),
              );
            } else {
              toSave.push(
                KubernetesService.create({ id: uuidv4(), ...svcProps }),
              );
            }
          }

          if (toSave.length > 0) await this.serviceRepo.saveMany(toSave);

          // Remove stale services no longer reported by agent
          const incomingSvcKeys = new Set(
            incoming.map(
              (svc) => `${namespaceIdMap.get(svc.namespace) ?? ""}/${svc.name}`,
            ),
          );
          const staleServices = existing.filter(
            (s) =>
              !incomingSvcKeys.has(
                `${s.getNamespaceId() ?? ""}/${s.getName()}`,
              ),
          );
          if (staleServices.length > 0)
            await this.serviceRepo.deleteMany(
              staleServices.map((s) => s.getId()),
            );

          this.logger.debug(
            `Upserted ${toSave.length}, removed ${staleServices.length} services in cluster ${clusterId}`,
          );
        }
      } catch (err) {
        this.logger.warn(
          `Service sync failed for cluster ${clusterId}: ${err}`,
        );
      }
    };

    const syncIngresses = async (): Promise<void> => {
      try {
        const incoming = payload.ingresses ?? [];
        if (incoming.length > 0) {
          const existing = await this.ingressRepo.findByClusterId(clusterId);
          const existingMap = new Map(
            existing.map((i) => [
              `${i.getNamespaceId() ?? ""}/${i.getName()}`,
              i,
            ]),
          );
          const toSave: KubernetesIngress[] = [];

          for (const ing of incoming) {
            const namespaceId = namespaceIdMap.get(ing.namespace);
            const key = `${namespaceId ?? ""}/${ing.name}`;
            const ex = existingMap.get(key);

            const props = {
              clusterId,
              namespaceId,
              organizationId,
              name: ing.name,
              namespace: ing.namespace,
              ingressClass: ing.ingress_class ?? "",
              rules: (ing.rules ?? []).map((r: any) => ({
                host: r.host ?? "",
                paths: (r.paths ?? []).map((p: any) => ({
                  path: p.path ?? "/",
                  pathType: p.path_type ?? "Prefix",
                  serviceName: p.service_name ?? "",
                  servicePort: p.service_port ?? "",
                })),
              })),
              tls: (ing.tls ?? []).map((t: any) => ({
                hosts: t.hosts ?? [],
                secretName: t.secret_name ?? "",
              })),
              loadBalancers: ing.load_balancers ?? [],
              labels: ing.labels ?? {},
              annotations: ing.annotations ?? {},
            };

            if (ex) {
              toSave.push(
                KubernetesIngress.reconstitute({
                  id: ex.getId(),
                  ...props,
                  createdAt: ex.getCreatedAt(),
                  updatedAt: now,
                }),
              );
            } else {
              toSave.push(KubernetesIngress.create({ id: uuidv4(), ...props }));
            }
          }

          if (toSave.length > 0) await this.ingressRepo.saveMany(toSave);

          // Remove stale ingresses
          const incomingKeys = new Set(
            incoming.map(
              (ing: any) =>
                `${namespaceIdMap.get(ing.namespace) ?? ""}/${ing.name}`,
            ),
          );
          const stale = existing.filter(
            (i) =>
              !incomingKeys.has(`${i.getNamespaceId() ?? ""}/${i.getName()}`),
          );
          if (stale.length > 0)
            await this.ingressRepo.deleteMany(stale.map((s) => s.getId()));

          this.logger.debug(
            `Upserted ${toSave.length}, removed ${stale.length} ingresses in cluster ${clusterId}`,
          );
        }
      } catch (err) {
        this.logger.warn(
          `Ingress sync failed for cluster ${clusterId}: ${err}`,
        );
      }
    };

    const syncGateways = async (): Promise<void> => {
      try {
        const incoming = payload.gateways ?? [];
        if (incoming.length > 0) {
          const existing = await this.gatewayRepo.findByClusterId(clusterId);
          const existingMap = new Map(
            existing.map((g) => [
              `${g.getNamespaceId() ?? ""}/${g.getName()}`,
              g,
            ]),
          );
          const toSave: KubernetesGateway[] = [];

          for (const gw of incoming) {
            const namespaceId = namespaceIdMap.get(gw.namespace);
            const key = `${namespaceId ?? ""}/${gw.name}`;
            const ex = existingMap.get(key);

            const props = {
              clusterId,
              namespaceId,
              organizationId,
              name: gw.name,
              namespace: gw.namespace,
              gatewayClassName: gw.gatewayClassName ?? "",
              listeners: (gw.listeners ?? []).map((l: any) => ({
                name: l.name ?? "",
                protocol: l.protocol ?? "",
                port: l.port ?? 0,
                tlsMode: l.tlsMode ?? "",
              })),
              addresses: (gw.addresses ?? []).map((a: any) => ({
                type: a.type ?? "",
                value: a.value ?? "",
              })),
              attachedRoutes: gw.attachedRoutes ?? 0,
              status: gw.status ?? "",
            };

            if (ex) {
              toSave.push(
                KubernetesGateway.reconstitute({
                  id: ex.getId(),
                  ...props,
                  createdAt: ex.getCreatedAt(),
                  updatedAt: now,
                }),
              );
            } else {
              toSave.push(KubernetesGateway.create({ id: uuidv4(), ...props }));
            }
          }

          if (toSave.length > 0) await this.gatewayRepo.saveMany(toSave);

          // Remove stale gateways
          const incomingKeys = new Set(
            incoming.map(
              (gw: any) =>
                `${namespaceIdMap.get(gw.namespace) ?? ""}/${gw.name}`,
            ),
          );
          const stale = existing.filter(
            (g) =>
              !incomingKeys.has(`${g.getNamespaceId() ?? ""}/${g.getName()}`),
          );
          if (stale.length > 0)
            await this.gatewayRepo.deleteMany(stale.map((s) => s.getId()));

          this.logger.debug(
            `Upserted ${toSave.length}, removed ${stale.length} gateways in cluster ${clusterId}`,
          );
        }
      } catch (err) {
        this.logger.warn(
          `Gateway sync failed for cluster ${clusterId}: ${err}`,
        );
      }
    };

    const syncHttpRoutes = async (): Promise<void> => {
      try {
        const incoming = payload.httpRoutes ?? [];
        if (incoming.length > 0) {
          const existing = await this.httpRouteRepo.findByClusterId(clusterId);
          const existingMap = new Map(
            existing.map((r) => [
              `${r.getNamespaceId() ?? ""}/${r.getName()}`,
              r,
            ]),
          );
          const toSave: KubernetesHttpRoute[] = [];

          for (const rt of incoming) {
            const namespaceId = namespaceIdMap.get(rt.namespace);
            const key = `${namespaceId ?? ""}/${rt.name}`;
            const ex = existingMap.get(key);

            const props = {
              clusterId,
              namespaceId,
              organizationId,
              name: rt.name,
              namespace: rt.namespace,
              parentRefs: (rt.parentRefs ?? []).map((p: any) => ({
                name: p.name ?? "",
                namespace: p.namespace ?? "",
                sectionName: p.sectionName ?? "",
              })),
              hostnames: rt.hostnames ?? [],
              rules: (rt.rules ?? []).map((ru: any) => ({
                matches: (ru.matches ?? []).map((m: any) => ({
                  pathType: m.pathType ?? "",
                  pathValue: m.pathValue ?? "",
                  method: m.method ?? "",
                })),
                backendRefs: (ru.backendRefs ?? []).map((b: any) => ({
                  name: b.name ?? "",
                  namespace: b.namespace ?? "",
                  port: b.port ?? 0,
                  weight: b.weight ?? 0,
                })),
              })),
            };

            if (ex) {
              toSave.push(
                KubernetesHttpRoute.reconstitute({
                  id: ex.getId(),
                  ...props,
                  createdAt: ex.getCreatedAt(),
                  updatedAt: now,
                }),
              );
            } else {
              toSave.push(
                KubernetesHttpRoute.create({ id: uuidv4(), ...props }),
              );
            }
          }

          if (toSave.length > 0) await this.httpRouteRepo.saveMany(toSave);

          // Remove stale HTTPRoutes
          const incomingKeys = new Set(
            incoming.map(
              (rt: any) =>
                `${namespaceIdMap.get(rt.namespace) ?? ""}/${rt.name}`,
            ),
          );
          const stale = existing.filter(
            (r) =>
              !incomingKeys.has(`${r.getNamespaceId() ?? ""}/${r.getName()}`),
          );
          if (stale.length > 0)
            await this.httpRouteRepo.deleteMany(stale.map((s) => s.getId()));

          this.logger.debug(
            `Upserted ${toSave.length}, removed ${stale.length} HTTPRoutes in cluster ${clusterId}`,
          );
        }
      } catch (err) {
        this.logger.warn(
          `HTTPRoute sync failed for cluster ${clusterId}: ${err}`,
        );
      }
    };

    const syncEvents = async (): Promise<void> => {
      try {
        const incoming = payload.events ?? [];
        if (incoming.length > 0) {
          // Events are upserted by a natural key (cluster + namespace + involved + reason)
          const existing = await this.eventRepo.findByClusterId(clusterId);
          const existingMap = new Map(
            existing.map((e) => [
              `${e.getNamespace() ?? ""}/${e.getInvolvedKind()}/${e.getInvolvedName()}/${e.getReason()}`,
              e,
            ]),
          );
          const toSave: KubernetesEvent[] = [];

          for (const ev of incoming) {
            const namespaceId = ev.namespace
              ? namespaceIdMap.get(ev.namespace)
              : undefined;
            const key = `${ev.namespace ?? ""}/${ev.involved_kind}/${ev.involved_name}/${ev.reason}`;
            const ex = existingMap.get(key);

            const firstTs = new Date(ev.first_timestamp);
            const lastTs = new Date(ev.last_timestamp);

            if (ex) {
              toSave.push(
                KubernetesEvent.reconstitute({
                  id: ex.getId(),
                  clusterId,
                  namespaceId,
                  organizationId,
                  type: ev.type as K8sEventType,
                  reason: ev.reason,
                  message: ev.message,
                  source: ev.source,
                  involvedKind: ev.involved_kind,
                  involvedName: ev.involved_name,
                  namespace: ev.namespace,
                  count: ev.count,
                  firstTimestamp: firstTs,
                  lastTimestamp: lastTs,
                  createdAt: ex.getCreatedAt(),
                  updatedAt: now,
                }),
              );
            } else {
              toSave.push(
                KubernetesEvent.create({
                  id: uuidv4(),
                  clusterId,
                  namespaceId,
                  organizationId,
                  type: ev.type as K8sEventType,
                  reason: ev.reason,
                  message: ev.message,
                  source: ev.source,
                  involvedKind: ev.involved_kind,
                  involvedName: ev.involved_name,
                  namespace: ev.namespace,
                  count: ev.count,
                  firstTimestamp: firstTs,
                  lastTimestamp: lastTs,
                }),
              );
            }
          }

          if (toSave.length > 0) await this.eventRepo.saveMany(toSave);

          // Remove stale events no longer reported by agent
          const incomingEvKeys = new Set(
            incoming.map(
              (ev) =>
                `${ev.namespace ?? ""}/${ev.involved_kind}/${ev.involved_name}/${ev.reason}`,
            ),
          );
          const staleEvents = existing.filter(
            (e) =>
              !incomingEvKeys.has(
                `${e.getNamespace() ?? ""}/${e.getInvolvedKind()}/${e.getInvolvedName()}/${e.getReason()}`,
              ),
          );
          if (staleEvents.length > 0)
            await this.eventRepo.deleteMany(staleEvents.map((e) => e.getId()));

          this.logger.debug(
            `Upserted ${toSave.length}, removed ${staleEvents.length} events in cluster ${clusterId}`,
          );

          // Write events to dedicated kubernetes_events ClickHouse table (non-fatal)
          try {
            const fmtNow = new Date()
              .toISOString()
              .replace("T", " ")
              .replace("Z", "");
            const eventChRecords = incoming.map((ev) => ({
              timestamp: fmtNow,
              cluster_id: clusterId,
              organization_id: organizationId,
              workspace_id: workspaceId || "",
              namespace: ev.namespace || "",
              type: ev.type || "Normal",
              reason: ev.reason || "",
              message: ev.message || "",
              source: ev.source || "",
              involved_kind: ev.involved_kind || "",
              involved_name: ev.involved_name || "",
              count: ev.count || 1,
              first_timestamp: ev.first_timestamp
                ? new Date(ev.first_timestamp)
                    .toISOString()
                    .replace("T", " ")
                    .replace("Z", "")
                : fmtNow,
              last_timestamp: ev.last_timestamp
                ? new Date(ev.last_timestamp)
                    .toISOString()
                    .replace("T", " ")
                    .replace("Z", "")
                : fmtNow,
            }));
            await this.clickhouse.insertK8sEvents(eventChRecords);
          } catch {
            // Non-fatal
          }

          // Dual-write K8s events to unified logs table (non-fatal)
          try {
            const fmtNow = new Date()
              .toISOString()
              .replace("T", " ")
              .replace("Z", "");
            const eventLogRecords = incoming.map((ev) => ({
              timestamp: fmtNow,
              cluster_id: clusterId,
              type: ev.type || "Normal",
              reason: ev.reason || "",
              message: ev.message || "",
              source: ev.source || "",
              involved_kind: ev.involved_kind || "",
              involved_name: ev.involved_name || "",
              namespace: ev.namespace || "",
              count: ev.count || 1,
              organization_id: organizationId,
              workspace_id: workspaceId || "",
              tenant_id: tenantId || "",
            }));
            await this.clickhouse.insertK8sEventsToMainLogs(eventLogRecords);
          } catch {
            // Non-fatal — primary event upsert already succeeded
          }
        }
      } catch (err) {
        this.logger.warn(`Event sync failed for cluster ${clusterId}: ${err}`);
      }
    };

    const syncPodLogs = async (): Promise<void> => {
      try {
        const logEntries = payload.pod_logs ?? [];
        if (logEntries.length > 0) {
          // Build a quick lookup: pod_name → { node_name, deployment_name, labels }
          const podMeta = new Map<
            string,
            {
              nodeName: string;
              deploymentName: string;
              labels: Record<string, string>;
            }
          >();
          for (const pod of payload.pods ?? []) {
            // Derive deployment name from pod name (strip -<replicaset-hash>-<pod-hash> suffix)
            // or fall back to app label
            const appLabel =
              pod.labels?.["app"] ??
              pod.labels?.["app.kubernetes.io/name"] ??
              "";
            const deploymentGuess =
              appLabel || pod.name.replace(/-[a-z0-9]+-[a-z0-9]+$/, "");
            podMeta.set(`${pod.namespace}/${pod.name}`, {
              nodeName: pod.node ?? "",
              deploymentName: deploymentGuess,
              labels: pod.labels ?? {},
            });
          }

          const cycleTs = payload.collected_at
            ? fmtTs(new Date(payload.collected_at))
            : fmtTs(now);

          const logRecords: KubernetesPodLogRecord[] = [];
          for (const entry of logEntries) {
            if (!entry.lines || entry.lines.length === 0) continue;
            const ts = entry.collected_at
              ? fmtTs(new Date(entry.collected_at))
              : cycleTs;
            const meta = podMeta.get(`${entry.namespace}/${entry.pod_name}`);
            for (const line of entry.lines) {
              logRecords.push({
                timestamp: ts,
                cluster_id: clusterId,
                organization_id: organizationId,
                workspace_id: workspaceId || "",
                namespace: entry.namespace,
                pod_name: entry.pod_name,
                container_name: entry.container_name,
                node_name: meta?.nodeName ?? "",
                deployment_name: meta?.deploymentName ?? "",
                log_line: line,
                labels: meta?.labels ?? {},
              });
            }
          }

          if (logRecords.length > 0) {
            // Primary write: K8s-specific table for kubernetes monitoring dashboard (7-day TTL)
            await this.clickhouse.insertKubernetesPodLogs(logRecords);
            // Secondary write: unified logs table for cross-service log search (30-day TTL)
            await this.clickhouse.insertKubernetesPodLogsToMainLogs(logRecords);
            this.logger.debug(
              `Inserted ${logRecords.length} pod log lines from ${logEntries.length} containers in cluster ${clusterId}`,
            );
          }
        }
      } catch (err) {
        this.logger.warn(
          `Pod log ingestion failed for cluster ${clusterId}: ${err}`,
        );
      }
    };

    const syncNodeLogs = async (): Promise<void> => {
      try {
        const nodeLogEntries = payload.node_logs ?? [];
        if (nodeLogEntries.length > 0) {
          const fmtNow = new Date()
            .toISOString()
            .replace("T", " ")
            .replace("Z", "");
          const records: {
            timestamp: string;
            cluster_id: string;
            organization_id: string;
            workspace_id: string;
            node_name: string;
            source: string;
            log_line: string;
          }[] = [];

          for (const entry of nodeLogEntries) {
            const ts = entry.collected_at || fmtNow;
            for (const line of entry.lines ?? []) {
              records.push({
                timestamp: ts,
                cluster_id: clusterId,
                organization_id: organizationId,
                workspace_id: workspaceId || "",
                node_name: entry.node_name,
                source: entry.source,
                log_line: line,
              });
            }
          }

          if (records.length > 0) {
            // Primary write: dedicated K8s node logs table (7-day TTL)
            await this.clickhouse.insertK8sNodeLogs(records);
            // Secondary write: unified logs table (30-day TTL)
            await this.clickhouse.insertK8sNodeLogsToMainLogs(records);
            this.logger.debug(
              `Inserted ${records.length} node log lines from ${nodeLogEntries.length} sources in cluster ${clusterId}`,
            );
          }
        }
      } catch (err) {
        this.logger.warn(
          `Node log ingestion failed for cluster ${clusterId}: ${err}`,
        );
      }
    };

    // Builds a bi-temporal K8s topology snapshot from the agent's real cluster
    // state so the Topology Explorer renders live data (no seeds). Reuses the
    // agent's existing sync payload; failures never break the entity sync.
    const syncTopologySnapshot = async (): Promise<void> => {
      try {
        const resources = clusterStateToSnapshotResources(payload);
        if (resources.length === 0) {
          this.logger.debug(
            `Topology snapshot skipped for cluster ${clusterId}: no mappable resources in payload`,
          );
          return;
        }
        const { snapshotId, nodeCount, edgeCount } =
          await this.topologyIngestion.ingest(
            organizationId,
            { clusterId, viewMode: "resources", resources },
            tenantId || "",
          );
        this.logger.debug(
          `Topology snapshot ${snapshotId} for cluster ${clusterId}: ${nodeCount} nodes, ${edgeCount} edges`,
        );
      } catch (err) {
        this.logger.warn(
          `Topology snapshot ingestion failed for cluster ${clusterId}: ${err}`,
        );
      }
    };

    // Persists the agent-reported NetworkPolicies (k8s_network_policies) so the
    // Network Policy page renders real data. Upsert by (cluster, namespace, name)
    // + prune stale. Failures never break the entity sync.
    const syncNetworkPolicies = async (): Promise<void> => {
      try {
        const incoming = payload.network_policies ?? [];
        const existing = await this.netpolRepo.find({
          where: { organizationId, clusterId },
        });
        const existingKey = new Map(
          existing.map((e) => [`${e.namespace}/${e.name}`, e]),
        );

        const rows: KubernetesNetworkPolicyEntity[] = incoming.map((np) => {
          const ex = existingKey.get(`${np.namespace}/${np.name}`);
          const podSelector = Object.entries(np.pod_selector ?? {})
            .map(([k, v]) => `${k}: ${v}`)
            .join(", ");
          return this.netpolRepo.create({
            ...(ex ? { id: ex.id, createdAt: ex.createdAt } : {}),
            organizationId,
            clusterId,
            name: np.name,
            namespace: np.namespace,
            podSelector,
            policyTypes: (np.policy_types ?? []).join(","),
            ingressRules: np.ingress_rule_count ?? (np.ingress_rules ?? []).length,
            egressRules: np.egress_rule_count ?? (np.egress_rules ?? []).length,
            status: "active",
            spec: {
              podSelector: np.pod_selector ?? {},
              policyTypes: np.policy_types ?? [],
              ingressRules: np.ingress_rules ?? [],
              egressRules: np.egress_rules ?? [],
              labels: np.labels ?? {},
            },
          });
        });

        if (rows.length > 0) await this.netpolRepo.save(rows);

        const incomingKeys = new Set(
          incoming.map((np) => `${np.namespace}/${np.name}`),
        );
        const stale = existing.filter(
          (e) => !incomingKeys.has(`${e.namespace}/${e.name}`),
        );
        if (stale.length > 0)
          await this.netpolRepo.delete(stale.map((e) => e.id));

        this.logger.debug(
          `Upserted ${rows.length}, removed ${stale.length} network policies in cluster ${clusterId}`,
        );
      } catch (err) {
        this.logger.warn(
          `NetworkPolicy sync failed for cluster ${clusterId}: ${err}`,
        );
      }
    };

    // Persists the agent-reported Helm releases (k8s_helm_releases) so the Helm
    // Release page renders real data. Upsert by (cluster, namespace, name) +
    // prune stale. Failures never break the entity sync.
    const syncHelmReleases = async (): Promise<void> => {
      try {
        const incoming = payload.helm_releases ?? [];
        const existing = await this.helmRepo.find({
          where: { organizationId, clusterId },
        });
        const existingKey = new Map(
          existing.map((e) => [`${e.namespace}/${e.name}`, e]),
        );

        const rows: KubernetesHelmReleaseEntity[] = incoming.map((h) => {
          const ex = existingKey.get(`${h.namespace}/${h.name}`);
          return this.helmRepo.create({
            ...(ex ? { id: ex.id, createdAt: ex.createdAt } : {}),
            organizationId,
            clusterId,
            name: h.name,
            namespace: h.namespace,
            chart: h.chart ?? "",
            version: h.version ?? "",
            appVersion: h.app_version ?? "",
            status: h.status ?? "deployed",
            revision: h.revision ?? 1,
            notes: h.notes ?? "",
            updatedAtHelm: h.updated ? new Date(h.updated) : null,
          });
        });

        if (rows.length > 0) await this.helmRepo.save(rows);

        const incomingKeys = new Set(
          incoming.map((h) => `${h.namespace}/${h.name}`),
        );
        const stale = existing.filter(
          (e) => !incomingKeys.has(`${e.namespace}/${e.name}`),
        );
        if (stale.length > 0)
          await this.helmRepo.delete(stale.map((e) => e.id));

        this.logger.debug(
          `Upserted ${rows.length}, removed ${stale.length} helm releases in cluster ${clusterId}`,
        );
      } catch (err) {
        this.logger.warn(
          `Helm release sync failed for cluster ${clusterId}: ${err}`,
        );
      }
    };

    // ── Execution plan ─────────────────────────────────────────────────────────
    // Group A: base entities — namespaces and nodes build the id maps used by
    // every namespace-scoped phase; PVs are independent.
    await Promise.all([syncNamespaces(), syncNodes(), syncPersistentVolumes()]);

    // Group B: namespace-scoped entities (need namespaceIdMap; pods also nodeIdMap).
    await Promise.all([
      syncPods(),
      syncDeployments(),
      syncPVCs(),
      syncWorkloads(),
      syncServices(),
      syncIngresses(),
      syncGateways(),
      syncHttpRoutes(),
      syncEvents(),
      syncNetworkPolicies(),
      syncHelmReleases(),
    ]);

    // Group C: cluster counts + ClickHouse snapshots (need savedNodes/savedPods
    // ids) and payload-only log ingestion.
    await Promise.all([
      syncClusterCounts(),
      syncClickHouseMetrics(),
      syncPodLogs(),
      syncNodeLogs(),
      syncTopologySnapshot(),
    ]);
  }
}
