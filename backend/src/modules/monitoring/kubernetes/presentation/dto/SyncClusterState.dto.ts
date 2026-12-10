/**
 * DTOs for the K8s cluster state sync endpoint.
 * Field names match the TFO Agent Go JSON tags exactly (snake_case).
 */

export class SyncContainerDto {
  name: string;
  image: string;
  ready: boolean;
  restart_count: number;
  status: string;
  cpu_usage?: number;      // cores (float64) — from metrics-server
  memory_usage?: number;   // bytes (int64) — from metrics-server
  cpu_request?: number;    // millicores
  cpu_limit?: number;      // millicores
  memory_request?: number; // bytes
  memory_limit?: number;   // bytes
  cpu_throttled?: number;          // seconds - from cAdvisor cpu.cfs_throttled_time
  memory_working_set?: number;     // bytes - from Kubelet /stats/summary
  memory_working_set_bytes?: number; // bytes - agent sends this field name variant
  oom_killed?: boolean;            // from lastState.terminated.reason === "OOMKilled"
  oom_kill_count?: number;         // total OOM kill count for this container
  // Describe-level fields
  volume_mounts?: { name: string; mount_path: string; sub_path?: string; read_only: boolean }[];
  command?: string[];
  args?: string[];
  working_dir?: string;
  liveness_probe?: Record<string, unknown>;
  readiness_probe?: Record<string, unknown>;
  startup_probe?: Record<string, unknown>;
  image_pull_policy?: string;
  last_termination_reason?: string;
  last_termination_code?: number;
}

export class SyncNodeDto {
  name: string;
  status: string; // "Ready" | "NotReady"
  roles: string[];
  kubelet_version?: string;
  container_runtime?: string;
  os?: string;
  architecture?: string;
  cpu_capacity?: number; // millicores (int64)
  cpu_allocatable?: number; // millicores (int64)
  memory_capacity?: number; // bytes (int64)
  memory_allocatable?: number; // bytes (int64)
  pods_capacity?: number;
  pods_count?: number;
  conditions?: Record<string, boolean>;
  cpu_usage?: number;
  memory_usage?: number;
  fs_used_bytes?: number;
  fs_capacity_bytes?: number;
  disk_read_bytes?: number;
  disk_write_bytes?: number;
  network_rx_bytes?: number;
  network_tx_bytes?: number;
  network_rx_drop?: number;
  internal_ip?: string;
  external_ip?: string;
  // Describe-level fields
  labels?: Record<string, string>;
  annotations?: Record<string, string>;
  taints?: { key: string; value?: string; effect: string }[];
  images?: { names: string[]; size_bytes: number }[];
  addresses?: { type: string; address: string }[];
  system_info?: Record<string, string>;
  created_at?: number; // Unix millis
}

export class SyncPodDto {
  name: string;
  namespace: string;
  node?: string;
  phase: string;
  restart_count: number;
  containers: SyncContainerDto[];
  ip?: string;
  qos_class?: string;
  labels?: Record<string, string>;
  annotations?: Record<string, string>;
  start_time?: string;
  ephemeral_storage_used?: number;
  ephemeral_storage_capacity?: number;
  // Describe-level fields
  owner_kind?: string;
  owner_name?: string;
  tolerations?: Record<string, unknown>[];
  volumes?: Record<string, unknown>[];
  init_containers?: SyncContainerDto[];
  service_account_name?: string;
  priority?: number;
  priority_class_name?: string;
  dns_policy?: string;
  host_network?: boolean;
  node_selector?: Record<string, string>;
  conditions?: Record<string, boolean>;
  created_at?: number; // Unix millis
}

export class SyncDeploymentAgentDto {
  name: string;
  namespace: string;
  replicas: number;
  ready_replicas: number;
  available_replicas: number;
  unavailable_replicas: number;
  updated_replicas: number;
  labels?: Record<string, string>;
  annotations?: Record<string, string>;
  conditions?: Record<string, boolean>;
  strategy?: Record<string, unknown>;
  containers?: { name: string; image: string }[];
  selector?: Record<string, string>;
  generation?: number;
  observed_generation?: number;
  // Describe-level fields
  min_ready_seconds?: number;
  revision_history_limit?: number;
  progress_deadline_seconds?: number;
  created_at?: number; // Unix millis
}

export class SyncNamespaceResourceQuotaUsageDto {
  used: string;
  hard: string;
}

export class SyncNamespaceResourceQuotaDto {
  cpu?: SyncNamespaceResourceQuotaUsageDto;
  memory?: SyncNamespaceResourceQuotaUsageDto;
  pods?: SyncNamespaceResourceQuotaUsageDto;
}

export class SyncNamespaceDto {
  name: string;
  phase: string;
  labels?: Record<string, string>;
  annotations?: Record<string, string>;
  resource_quota?: SyncNamespaceResourceQuotaDto;
  // Describe-level fields
  limit_ranges?: Record<string, unknown>[];
  created_at?: number; // Unix millis
}

export class SyncPVClaimRefDto {
  name: string;
  namespace: string;
}

export class SyncPVDto {
  name: string;
  storage_class: string;
  capacity: number;
  phase: string;
  access_modes: string[];
  reclaim_policy: string;
  volume_mode?: string;
  claim_ref?: SyncPVClaimRefDto;
  // Describe-level fields
  labels?: Record<string, string>;
  annotations?: Record<string, string>;
  mount_options?: string[];
  created_at?: number;
}

export class SyncPVCDto {
  name: string;
  namespace: string;
  storage_class: string;
  capacity: number;
  phase: string;
  access_modes: string[];
  volume_name?: string;
  volume_mode?: string;
  // Describe-level fields
  labels?: Record<string, string>;
  annotations?: Record<string, string>;
  conditions?: Record<string, unknown>[];
  created_at?: number;
}

/** Agent: WorkloadState — covers StatefulSet, DaemonSet, ReplicaSet, Job, CronJob */
export class SyncWorkloadDto {
  kind: string; // StatefulSet | DaemonSet | ReplicaSet | Job | CronJob
  name: string;
  namespace: string;
  desired: number;
  current: number;
  ready: number;
  succeeded?: number; // Job/CronJob
  failed?: number; // Job
  active?: number; // CronJob
}

/** Agent: ServiceState */
export class SyncServiceDto {
  name: string;
  namespace: string;
  type: string;
  cluster_ip?: string;
  external_ips?: string[];
  ports?: { name?: string; protocol?: string; port?: number; target_port?: string; node_port?: number }[];
  selector?: Record<string, string>;
  labels?: Record<string, string>;
  annotations?: Record<string, string>;
  endpoint_count: number;
  created_at?: number;
  // Describe-level fields
  session_affinity?: string;
  external_traffic_policy?: string;
  health_check_node_port?: number;
  load_balancer_source_ranges?: string[];
}

/** Agent: EventState */
export class SyncK8sEventDto {
  type: string; // Normal | Warning
  reason: string;
  message: string;
  source: string;
  involved_kind: string;
  involved_name: string;
  namespace?: string;
  count: number;
  first_timestamp: number; // Unix millis
  last_timestamp: number; // Unix millis
}

/** Agent: NamespaceNetworkStats — per-namespace network aggregated from Kubelet summary */
export class SyncNamespaceNetworkStatsDto {
  namespace: string;
  rx_bytes: number; // cumulative rx bytes
  tx_bytes: number; // cumulative tx bytes
  rx_errors?: number;
  tx_errors?: number;
}

/** Agent: PodLogEntry — one entry per container per collection cycle */
export class SyncPodLogEntryDto {
  namespace: string;
  pod_name: string;
  container_name: string;
  lines: string[];         // raw log lines (empty lines already filtered by agent)
  collected_at?: string;   // ISO8601 — cycle timestamp
}

/** Agent: NodeLogEntry — one entry per node log source per collection cycle */
export class SyncNodeLogEntryDto {
  node_name: string;
  source: string;          // kubelet, kube-proxy, containerd
  lines?: string[];
  collected_at?: string;   // ISO8601 — cycle timestamp
}

/** Agent: per-instance API Server metrics snapshot */
export class SyncApiServerInstanceDto {
  instance: string;
  requests_per_sec?: number;
  avg_latency_ms?: number;
  error_rate_percent?: number;
  cpu_usage?: number;     // cores
  memory_usage?: number;  // bytes
  work_queue_depth?: number;
}

/** Agent: API Server metrics — aggregated from /metrics endpoint */
export class SyncApiServerMetricsDto {
  health_status?: number;  // 1=healthy, 0=down
  instances?: SyncApiServerInstanceDto[];
  requests_by_code?: Record<string, number>;   // {"200": 142, "404": 5}
  requests_by_verb?: Record<string, number>;   // {"GET": 100, "POST": 20}
}

/** Agent: CoreDNS metrics — aggregated from /metrics endpoint */
export class SyncCoreDnsMetricsDto {
  health_status?: number;
  pod_count?: number;
  requests_per_sec?: number;
  cache_hit_rate_percent?: number;
  avg_duration_ms?: number;
  requests_by_rcode?: Record<string, number>;  // {"NOERROR": 1200}
  upstream_requests_per_sec?: number;
  error_rate?: number;
  cpu_usage?: number;
  memory_usage?: number;
}

/** Agent: PV I/O metrics from Kubelet volume stats (mapped from PVC via ClaimRef) */
export class SyncPVIOStatsDto {
  pv_name: string;
  namespace?: string;
  used_bytes?: number;
  capacity_bytes?: number;
  available_bytes?: number;
  inodes_used?: number;
  inodes?: number;
  iops_read?: number;
  iops_write?: number;
  throughput_read?: number; // bytes/s
  throughput_write?: number; // bytes/s
}

export class SyncHPADto {
  name: string;
  namespace?: string;
  scale_target_kind?: string;
  scale_target_name?: string;
  min_replicas?: number;
  max_replicas?: number;
  current_replicas?: number;
  desired_replicas?: number;
  conditions?: Record<string, boolean>;
  labels?: Record<string, string>;
}

export class SyncPDBDto {
  name: string;
  namespace?: string;
  current_healthy?: number;
  desired_healthy?: number;
  expected_pods?: number;
  disruptions_allowed?: number;
  labels?: Record<string, string>;
}

/** Agent: HelmReleaseState — one entry per Helm release (from helm.sh/release.v1 secrets) */
export class SyncHelmReleaseDto {
  name: string;
  namespace: string;
  chart: string;
  version?: string;
  app_version?: string;
  status?: string; // deployed | failed | pending | superseded | uninstalling
  revision?: number;
  updated?: number; // Unix millis (release last_deployed)
  notes?: string;
}

/** Agent: NetworkPolicyState — one entry per K8s NetworkPolicy */
export class SyncNetworkPolicyDto {
  name: string;
  namespace: string;
  policy_types?: string[]; // Ingress, Egress
  pod_selector?: Record<string, string>; // empty = all pods
  ingress_rule_count?: number;
  egress_rule_count?: number;
  ingress_rules?: Record<string, unknown>[];
  egress_rules?: Record<string, unknown>[];
  labels?: Record<string, string>;
  created_at?: number; // Unix millis
}

export class SyncClusterStateDto {
  cluster_name?: string;
  cluster_provider?: string;
  collected_at?: string; // ISO8601
  agent_endpoint?: string; // Agent HTTP API URL for real-time queries
  nodes?: SyncNodeDto[];
  pods?: SyncPodDto[];
  deployments?: SyncDeploymentAgentDto[];
  namespaces?: SyncNamespaceDto[];
  pvs?: SyncPVDto[];
  pvcs?: SyncPVCDto[];
  statefulsets?: SyncWorkloadDto[];
  daemonsets?: SyncWorkloadDto[];
  replicasets?: SyncWorkloadDto[];
  jobs?: SyncWorkloadDto[];
  cronjobs?: SyncWorkloadDto[];
  services?: SyncServiceDto[];
  endpoints?: any[];
  ingresses?: any[];
  gateways?: any[]; // Gateway API resources (from NGF / Gateway API collector)
  httpRoutes?: any[]; // Gateway API HTTPRoute resources
  events?: SyncK8sEventDto[];
  network_stats?: SyncNamespaceNetworkStatsDto[];
  pod_logs?: SyncPodLogEntryDto[]; // from KUBERNETES-POD-LOGS collector
  node_logs?: SyncNodeLogEntryDto[]; // from KUBERNETES-NODE-LOGS collector
  apiserver_metrics?: SyncApiServerMetricsDto;
  coredns_metrics?: SyncCoreDnsMetricsDto;
  pv_io_stats?: SyncPVIOStatsDto[];
  hpas?: SyncHPADto[];
  pdbs?: SyncPDBDto[];
  network_policies?: SyncNetworkPolicyDto[];
  helm_releases?: SyncHelmReleaseDto[];
}
