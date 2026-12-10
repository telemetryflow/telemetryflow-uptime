import { AggregateRoot } from "@/shared/domain/base/AggregateRoot";
import {
  ClusterId,
  K8sProvider,
  K8sProviderEnum,
  ClusterStatus,
  ClusterStatusEnum,
} from "../value-objects";

export interface KubernetesClusterProps {
  id: ClusterId;
  name: string;
  displayName?: string;
  apiServerUrl?: string;
  version?: string;
  provider: K8sProvider;
  region?: string;
  status: ClusterStatus;
  nodeCount: number;
  podCount: number;
  namespaceCount: number;
  labels: Record<string, string>;
  annotations: Record<string, string>;
  organizationId: string;
  workspaceId?: string;
  tenantId?: string;
  /** UUID of the API Key bound to this cluster for TFO Agent ingestion auth */
  apiKeyId?: string;
  /** Agent HTTP API endpoint URL for real-time K8s queries */
  agentEndpoint?: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
}

export class KubernetesCluster extends AggregateRoot<ClusterId> {
  private name: string;
  private displayName?: string;
  private apiServerUrl?: string;
  private version?: string;
  private provider: K8sProvider;
  private region?: string;
  private status: ClusterStatus;
  private nodeCount: number;
  private podCount: number;
  private namespaceCount: number;
  private labels: Record<string, string>;
  private annotations: Record<string, string>;
  private organizationId: string;
  private workspaceId?: string;
  private tenantId?: string;
  private apiKeyId?: string;
  private agentEndpoint?: string;
  private createdAt: Date;
  private updatedAt: Date;
  private deletedAt?: Date;

  private constructor(props: KubernetesClusterProps) {
    super();
    this._id = props.id;
    this.name = props.name;
    this.displayName = props.displayName;
    this.apiServerUrl = props.apiServerUrl;
    this.version = props.version;
    this.provider = props.provider;
    this.region = props.region;
    this.status = props.status;
    this.nodeCount = props.nodeCount;
    this.podCount = props.podCount;
    this.namespaceCount = props.namespaceCount;
    this.labels = props.labels;
    this.annotations = props.annotations;
    this.organizationId = props.organizationId;
    this.workspaceId = props.workspaceId;
    this.tenantId = props.tenantId;
    this.apiKeyId = props.apiKeyId;
    this.agentEndpoint = props.agentEndpoint;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
    this.deletedAt = props.deletedAt;
  }

  static create(props: {
    name: string;
    displayName?: string;
    apiServerUrl?: string;
    version?: string;
    provider: string;
    region?: string;
    labels?: Record<string, string>;
    annotations?: Record<string, string>;
    organizationId: string;
    workspaceId?: string;
    tenantId?: string;
    apiKeyId?: string;
  }): KubernetesCluster {
    const id = ClusterId.generate();
    const now = new Date();

    return new KubernetesCluster({
      id,
      name: props.name,
      displayName: props.displayName,
      apiServerUrl: props.apiServerUrl,
      version: props.version,
      provider: K8sProvider.create(props.provider),
      region: props.region,
      status: ClusterStatus.fromEnum(ClusterStatusEnum.UNKNOWN),
      nodeCount: 0,
      podCount: 0,
      namespaceCount: 0,
      labels: props.labels || {},
      annotations: props.annotations || {},
      organizationId: props.organizationId,
      workspaceId: props.workspaceId,
      tenantId: props.tenantId,
      apiKeyId: props.apiKeyId,
      createdAt: now,
      updatedAt: now,
    });
  }

  static reconstitute(props: {
    id: string;
    name: string;
    displayName?: string;
    apiServerUrl?: string;
    version?: string;
    provider: string;
    region?: string;
    status: string;
    nodeCount: number;
    podCount: number;
    namespaceCount: number;
    labels: Record<string, string>;
    annotations: Record<string, string>;
    organizationId: string;
    workspaceId?: string;
    tenantId?: string;
    apiKeyId?: string;
    agentEndpoint?: string;
    createdAt: Date;
    updatedAt: Date;
    deletedAt?: Date;
  }): KubernetesCluster {
    return new KubernetesCluster({
      id: ClusterId.fromString(props.id),
      name: props.name,
      displayName: props.displayName,
      apiServerUrl: props.apiServerUrl,
      version: props.version,
      provider: K8sProvider.create(props.provider),
      region: props.region,
      status: ClusterStatus.create(props.status),
      nodeCount: props.nodeCount,
      podCount: props.podCount,
      namespaceCount: props.namespaceCount,
      labels: props.labels,
      annotations: props.annotations,
      organizationId: props.organizationId,
      workspaceId: props.workspaceId,
      tenantId: props.tenantId,
      apiKeyId: props.apiKeyId,
      agentEndpoint: props.agentEndpoint,
      createdAt: props.createdAt,
      updatedAt: props.updatedAt,
      deletedAt: props.deletedAt,
    });
  }

  // Getters
  getId(): ClusterId {
    return this._id;
  }
  getName(): string {
    return this.name;
  }
  getDisplayName(): string | undefined {
    return this.displayName;
  }
  getApiServerUrl(): string | undefined {
    return this.apiServerUrl;
  }
  getVersion(): string | undefined {
    return this.version;
  }
  getProvider(): K8sProvider {
    return this.provider;
  }
  getRegion(): string | undefined {
    return this.region;
  }
  getStatus(): ClusterStatus {
    return this.status;
  }
  getNodeCount(): number {
    return this.nodeCount;
  }
  getPodCount(): number {
    return this.podCount;
  }
  getNamespaceCount(): number {
    return this.namespaceCount;
  }
  getLabels(): Record<string, string> {
    return { ...this.labels };
  }
  getAnnotations(): Record<string, string> {
    return { ...this.annotations };
  }
  getOrganizationId(): string {
    return this.organizationId;
  }
  getWorkspaceId(): string | undefined {
    return this.workspaceId;
  }
  getTenantId(): string | undefined {
    return this.tenantId;
  }
  getApiKeyId(): string | undefined {
    return this.apiKeyId;
  }
  getCreatedAt(): Date {
    return this.createdAt;
  }
  getUpdatedAt(): Date {
    return this.updatedAt;
  }
  getDeletedAt(): Date | undefined {
    return this.deletedAt;
  }

  // Methods
  update(props: {
    name?: string;
    displayName?: string;
    apiServerUrl?: string;
    version?: string;
    region?: string;
    labels?: Record<string, string>;
    annotations?: Record<string, string>;
  }): void {
    if (props.name) this.name = props.name;
    if (props.displayName !== undefined) this.displayName = props.displayName;
    if (props.apiServerUrl !== undefined)
      this.apiServerUrl = props.apiServerUrl;
    if (props.version !== undefined) this.version = props.version;
    if (props.region !== undefined) this.region = props.region;
    if (props.labels) this.labels = props.labels;
    if (props.annotations) this.annotations = props.annotations;
    this.updatedAt = new Date();
  }

  /**
   * Bind or rebind an API Key to this cluster.
   * Pass null to unbind (set apiKeyId = undefined).
   */
  bindApiKey(apiKeyId: string | null): void {
    this.apiKeyId = apiKeyId ?? undefined;
    this.updatedAt = new Date();
  }

  updateStatus(status: ClusterStatusEnum): void {
    this.status = ClusterStatus.fromEnum(status);
    this.updatedAt = new Date();
  }

  getAgentEndpoint(): string | undefined {
    return this.agentEndpoint;
  }

  updateAgentEndpoint(endpoint: string | undefined): void {
    this.agentEndpoint = endpoint;
    this.updatedAt = new Date();
  }

  updateCounts(
    nodeCount: number,
    podCount: number,
    namespaceCount: number,
  ): void {
    this.nodeCount = nodeCount;
    this.podCount = podCount;
    this.namespaceCount = namespaceCount;
    this.updatedAt = new Date();
  }

  delete(): void {
    this.deletedAt = new Date();
    this.updatedAt = new Date();
  }
}
