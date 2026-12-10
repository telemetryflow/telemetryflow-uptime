import { DataSource } from "typeorm";
import { Logger } from "@nestjs/common";
import { BaseSeed } from "@/database/shared/BaseSeed";
import { v4 as uuidv4 } from "uuid";

/**
 * Kubernetes Module Seeds
 *
 * Creates sample Kubernetes clusters, nodes, namespaces, pods, and deployments
 * for testing and demonstration purposes.
 */

export class KubernetesClustersSeed extends BaseSeed {
  name = "KubernetesClustersSeed";
  moduleName = "monitoring-kubernetes";
  order = 1;

  private dataSource!: DataSource;

  async run(dataSource: DataSource): Promise<void> {
    this.dataSource = dataSource;

    const demoSeeding =
      process.env.TELEMETRYFLOW_USE_MOCK === "true" ||
      (process.env.SEED_DEMO_DATA || "false").toLowerCase() === "true";
    if (!demoSeeding) {
      this.log(
        "  ⏭️  Kubernetes seeds skipped (set TELEMETRYFLOW_USE_MOCK=true or SEED_DEMO_DATA=true). Clusters are populated by real agents.",
      );
      return;
    }

    this.log("☸️  Seeding Kubernetes clusters...");

    // Get default organization (prefer TELEMETRIDATA, fall back to first org)
    let orgResult = await this.dataSource.query(
      `SELECT organization_id FROM organizations WHERE code = 'TELEMETRIDATA' AND deleted_at IS NULL LIMIT 1`,
    );
    if (!orgResult.length) {
      orgResult = await this.dataSource.query(
        `SELECT organization_id FROM organizations WHERE deleted_at IS NULL ORDER BY created_at ASC LIMIT 1`,
      );
    }

    if (!orgResult.length) {
      this.log("⚠️  No organization found. Skipping Kubernetes seeds.");
      return;
    }

    const organizationId = orgResult[0].organization_id;

    // Check if kubernetes_clusters table exists
    const tableExists = await this.dataSource.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_name = 'kubernetes_clusters'
      )
    `);

    if (!tableExists[0].exists) {
      this.log(
        "  ℹ️  Kubernetes clusters table does not exist yet. Run migrations first.",
      );
      return;
    }

    // Create clusters
    const clusters = [
      {
        id: uuidv4(),
        name: "prod-us-east-1",
        displayName: "Production US East",
        apiServerUrl: "https://k8s-prod-us-east.telemetryflow.id:6443",
        version: "1.28.4",
        provider: "aws",
        region: "us-east-1",
        status: "healthy",
        nodeCount: 5,
        podCount: 45,
        namespaceCount: 8,
        labels: JSON.stringify({ env: "production", region: "us-east-1" }),
        annotations: JSON.stringify({ "telemetryflow.id/managed": "true" }),
        organizationId,
      },
      {
        id: uuidv4(),
        name: "prod-eu-west-1",
        displayName: "Production EU West",
        apiServerUrl: "https://k8s-prod-eu-west.telemetryflow.id:6443",
        version: "1.28.4",
        provider: "aws",
        region: "eu-west-1",
        status: "healthy",
        nodeCount: 3,
        podCount: 28,
        namespaceCount: 6,
        labels: JSON.stringify({ env: "production", region: "eu-west-1" }),
        annotations: JSON.stringify({ "telemetryflow.id/managed": "true" }),
        organizationId,
      },
      {
        id: uuidv4(),
        name: "staging-us-east-1",
        displayName: "Staging US East",
        apiServerUrl: "https://k8s-staging.telemetryflow.id:6443",
        version: "1.29.0",
        provider: "gcp",
        region: "us-east1",
        status: "healthy",
        nodeCount: 2,
        podCount: 15,
        namespaceCount: 5,
        labels: JSON.stringify({ env: "staging", region: "us-east1" }),
        annotations: JSON.stringify({ "telemetryflow.id/managed": "true" }),
        organizationId,
      },
      {
        id: uuidv4(),
        name: "dev-local",
        displayName: "Development Local",
        apiServerUrl: "https://localhost:6443",
        version: "1.29.1",
        provider: "kind",
        region: "local",
        status: "healthy",
        nodeCount: 1,
        podCount: 8,
        namespaceCount: 4,
        labels: JSON.stringify({ env: "development", region: "local" }),
        annotations: JSON.stringify({ "telemetryflow.id/managed": "true" }),
        organizationId,
      },
    ];

    const clusterIds: string[] = [];

    for (const cluster of clusters) {
      const exists = await this.dataSource.query(
        `SELECT id FROM kubernetes_clusters WHERE organization_id = $1 AND name = $2 AND deleted_at IS NULL`,
        [cluster.organizationId, cluster.name],
      );

      if (exists.length > 0) {
        this.logSkip(`  ⏭️  Cluster "${cluster.displayName}" already exists`);
        clusterIds.push(exists[0].id);
        continue;
      }

      await this.dataSource.query(
        `INSERT INTO kubernetes_clusters (
          id, name, display_name, api_server_url, version, provider, region, status,
          node_count, pod_count, namespace_count, labels, annotations,
          organization_id, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, NOW(), NOW())`,
        [
          cluster.id,
          cluster.name,
          cluster.displayName,
          cluster.apiServerUrl,
          cluster.version,
          cluster.provider,
          cluster.region,
          cluster.status,
          cluster.nodeCount,
          cluster.podCount,
          cluster.namespaceCount,
          cluster.labels,
          cluster.annotations,
          cluster.organizationId,
        ],
      );

      clusterIds.push(cluster.id);
      this.logSuccess(`  ✅ Created cluster: ${cluster.displayName}`);
    }

    // Seed nodes, namespaces, pods, deployments and services for EVERY cluster
    // (not just the first) so cluster-scoped pages — Resource Topology, Nodes,
    // Deployments — have data regardless of which cluster the UI selects.
    for (const cid of clusterIds) {
      await this.seedNodes(cid, organizationId);
      await this.seedNamespaces(cid, organizationId);
      await this.seedServices(cid, organizationId);
    }

    this.logSuccess("☸️  Kubernetes clusters seeding completed!");
  }

  private async seedNodes(
    clusterId: string,
    organizationId: string,
  ): Promise<void> {
    this.log("  📦 Seeding Kubernetes nodes...");

    const tableExists = await this.dataSource.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_name = 'kubernetes_nodes'
      )
    `);

    if (!tableExists[0].exists) {
      this.log("    ℹ️  Kubernetes nodes table does not exist yet.");
      return;
    }

    const nodes = [
      {
        id: uuidv4(),
        clusterId,
        name: "ip-10-0-1-10.ec2.internal",
        uid: uuidv4(),
        status: "Ready",
        roles: JSON.stringify(["control-plane", "master"]),
        kubernetesVersion: "v1.28.4",
        osImage: "Amazon Linux 2023",
        containerRuntime: "containerd://1.7.11",
        cpuCapacity: "4",
        memoryCapacity: "16Gi",
        podCapacity: 110,
        labels: JSON.stringify({
          "node-role.kubernetes.io/control-plane": "",
          "kubernetes.io/arch": "amd64",
          "kubernetes.io/os": "linux",
          "topology.kubernetes.io/zone": "us-east-1a",
        }),
        annotations: JSON.stringify({}),
        conditions: JSON.stringify([
          { type: "Ready", status: "True", reason: "KubeletReady" },
          {
            type: "MemoryPressure",
            status: "False",
            reason: "KubeletHasSufficientMemory",
          },
          {
            type: "DiskPressure",
            status: "False",
            reason: "KubeletHasNoDiskPressure",
          },
        ]),
      },
      {
        id: uuidv4(),
        clusterId,
        name: "ip-10-0-1-20.ec2.internal",
        uid: uuidv4(),
        status: "Ready",
        roles: JSON.stringify(["worker"]),
        kubernetesVersion: "v1.28.4",
        osImage: "Amazon Linux 2023",
        containerRuntime: "containerd://1.7.11",
        cpuCapacity: "8",
        memoryCapacity: "32Gi",
        podCapacity: 110,
        labels: JSON.stringify({
          "node-role.kubernetes.io/worker": "",
          "kubernetes.io/arch": "amd64",
          "kubernetes.io/os": "linux",
          "topology.kubernetes.io/zone": "us-east-1b",
          "node.kubernetes.io/instance-type": "m5.2xlarge",
        }),
        annotations: JSON.stringify({}),
        conditions: JSON.stringify([
          { type: "Ready", status: "True", reason: "KubeletReady" },
          {
            type: "MemoryPressure",
            status: "False",
            reason: "KubeletHasSufficientMemory",
          },
        ]),
      },
      {
        id: uuidv4(),
        clusterId,
        name: "ip-10-0-1-21.ec2.internal",
        uid: uuidv4(),
        status: "Ready",
        roles: JSON.stringify(["worker"]),
        kubernetesVersion: "v1.28.4",
        osImage: "Amazon Linux 2023",
        containerRuntime: "containerd://1.7.11",
        cpuCapacity: "8",
        memoryCapacity: "32Gi",
        podCapacity: 110,
        labels: JSON.stringify({
          "node-role.kubernetes.io/worker": "",
          "kubernetes.io/arch": "amd64",
          "kubernetes.io/os": "linux",
          "topology.kubernetes.io/zone": "us-east-1c",
          "node.kubernetes.io/instance-type": "m5.2xlarge",
        }),
        annotations: JSON.stringify({}),
        conditions: JSON.stringify([
          { type: "Ready", status: "True", reason: "KubeletReady" },
        ]),
      },
      {
        id: uuidv4(),
        clusterId,
        name: "ip-10-0-1-30.ec2.internal",
        uid: uuidv4(),
        status: "NotReady",
        roles: JSON.stringify(["worker"]),
        kubernetesVersion: "v1.28.4",
        osImage: "Amazon Linux 2023",
        containerRuntime: "containerd://1.7.11",
        cpuCapacity: "8",
        memoryCapacity: "32Gi",
        podCapacity: 110,
        labels: JSON.stringify({
          "node-role.kubernetes.io/worker": "",
          "kubernetes.io/arch": "amd64",
          "kubernetes.io/os": "linux",
          "topology.kubernetes.io/zone": "us-east-1a",
        }),
        annotations: JSON.stringify({}),
        conditions: JSON.stringify([
          { type: "Ready", status: "False", reason: "KubeletNotReady" },
          {
            type: "MemoryPressure",
            status: "True",
            reason: "KubeletHasInsufficientMemory",
          },
        ]),
      },
    ];

    for (const node of nodes) {
      const exists = await this.dataSource.query(
        `SELECT id FROM kubernetes_nodes WHERE cluster_id = $1 AND name = $2`,
        [node.clusterId, node.name],
      );

      if (exists.length > 0) {
        this.logSkip(`    ⏭️  Node "${node.name}" already exists`);
        continue;
      }

      await this.dataSource.query(
        `INSERT INTO kubernetes_nodes (
          id, cluster_id, name, uid, status, roles, kubernetes_version, os_image,
          container_runtime, cpu_capacity, memory_capacity, pod_capacity,
          labels, annotations, conditions, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, NOW(), NOW())`,
        [
          node.id,
          node.clusterId,
          node.name,
          node.uid,
          node.status,
          node.roles,
          node.kubernetesVersion,
          node.osImage,
          node.containerRuntime,
          node.cpuCapacity,
          node.memoryCapacity,
          node.podCapacity,
          node.labels,
          node.annotations,
          node.conditions,
        ],
      );

      this.logSuccess(`    ✅ Created node: ${node.name}`);
    }
  }

  private async seedNamespaces(
    clusterId: string,
    organizationId: string,
  ): Promise<void> {
    this.log("  📁 Seeding Kubernetes namespaces...");

    const tableExists = await this.dataSource.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_name = 'kubernetes_namespaces'
      )
    `);

    if (!tableExists[0].exists) {
      this.log("    ℹ️  Kubernetes namespaces table does not exist yet.");
      return;
    }

    const namespaces = [
      {
        id: uuidv4(),
        clusterId,
        name: "default",
        uid: uuidv4(),
        status: "Active",
        labels: JSON.stringify({ "kubernetes.io/metadata.name": "default" }),
        annotations: JSON.stringify({}),
      },
      {
        id: uuidv4(),
        clusterId,
        name: "kube-system",
        uid: uuidv4(),
        status: "Active",
        labels: JSON.stringify({
          "kubernetes.io/metadata.name": "kube-system",
        }),
        annotations: JSON.stringify({}),
      },
      {
        id: uuidv4(),
        clusterId,
        name: "monitoring",
        uid: uuidv4(),
        status: "Active",
        labels: JSON.stringify({
          "kubernetes.io/metadata.name": "monitoring",
          "app.kubernetes.io/part-of": "observability",
        }),
        annotations: JSON.stringify({
          description: "Monitoring stack namespace",
        }),
      },
      {
        id: uuidv4(),
        clusterId,
        name: "telemetryflow",
        uid: uuidv4(),
        status: "Active",
        labels: JSON.stringify({
          "kubernetes.io/metadata.name": "telemetryflow",
          "app.kubernetes.io/managed-by": "telemetryflow",
        }),
        annotations: JSON.stringify({
          description: "TelemetryFlow application namespace",
        }),
      },
      {
        id: uuidv4(),
        clusterId,
        name: "ingress-nginx",
        uid: uuidv4(),
        status: "Active",
        labels: JSON.stringify({
          "kubernetes.io/metadata.name": "ingress-nginx",
          "app.kubernetes.io/name": "ingress-nginx",
        }),
        annotations: JSON.stringify({}),
      },
      {
        id: uuidv4(),
        clusterId,
        name: "cert-manager",
        uid: uuidv4(),
        status: "Active",
        labels: JSON.stringify({
          "kubernetes.io/metadata.name": "cert-manager",
        }),
        annotations: JSON.stringify({}),
      },
    ];

    const namespaceIds: Record<string, string> = {};

    for (const ns of namespaces) {
      const exists = await this.dataSource.query(
        `SELECT id FROM kubernetes_namespaces WHERE cluster_id = $1 AND name = $2`,
        [ns.clusterId, ns.name],
      );

      if (exists.length > 0) {
        this.logSkip(`    ⏭️  Namespace "${ns.name}" already exists`);
        namespaceIds[ns.name] = exists[0].id;
        continue;
      }

      await this.dataSource.query(
        `INSERT INTO kubernetes_namespaces (
          id, cluster_id, name, uid, status, labels, annotations, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())`,
        [
          ns.id,
          ns.clusterId,
          ns.name,
          ns.uid,
          ns.status,
          ns.labels,
          ns.annotations,
        ],
      );

      namespaceIds[ns.name] = ns.id;
      this.logSuccess(`    ✅ Created namespace: ${ns.name}`);
    }

    // Seed pods and deployments
    if (namespaceIds["telemetryflow"]) {
      await this.seedPods(clusterId, namespaceIds, organizationId);
      await this.seedDeployments(clusterId, namespaceIds, organizationId);
    }
  }

  private async seedPods(
    clusterId: string,
    namespaceIds: Record<string, string>,
    organizationId: string,
  ): Promise<void> {
    this.log("  🐳 Seeding Kubernetes pods...");

    const tableExists = await this.dataSource.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_name = 'kubernetes_pods'
      )
    `);

    if (!tableExists[0].exists) {
      this.log("    ℹ️  Kubernetes pods table does not exist yet.");
      return;
    }

    const pods = [
      // TelemetryFlow application pods
      {
        id: uuidv4(),
        clusterId,
        namespaceId: namespaceIds["telemetryflow"],
        name: "telemetryflow-api-7d9f5c4b8-x2k9l",
        uid: uuidv4(),
        phase: "Running",
        ip: "10.244.1.15",
        qosClass: "Guaranteed",
        restartCount: 0,
        containers: JSON.stringify([
          {
            name: "api",
            image: "telemetryflow/api:1.5.0",
            ready: true,
            restartCount: 0,
          },
        ]),
        labels: JSON.stringify({
          app: "telemetryflow-api",
          "pod-template-hash": "7d9f5c4b8",
        }),
        annotations: JSON.stringify({}),
        conditions: JSON.stringify([
          { type: "Ready", status: "True" },
          { type: "ContainersReady", status: "True" },
        ]),
      },
      {
        id: uuidv4(),
        clusterId,
        namespaceId: namespaceIds["telemetryflow"],
        name: "telemetryflow-api-7d9f5c4b8-m3j8p",
        uid: uuidv4(),
        phase: "Running",
        ip: "10.244.2.22",
        qosClass: "Guaranteed",
        restartCount: 0,
        containers: JSON.stringify([
          {
            name: "api",
            image: "telemetryflow/api:1.5.0",
            ready: true,
            restartCount: 0,
          },
        ]),
        labels: JSON.stringify({
          app: "telemetryflow-api",
          "pod-template-hash": "7d9f5c4b8",
        }),
        annotations: JSON.stringify({}),
        conditions: JSON.stringify([{ type: "Ready", status: "True" }]),
      },
      {
        id: uuidv4(),
        clusterId,
        namespaceId: namespaceIds["telemetryflow"],
        name: "telemetryflow-collector-6c8b7a5d-j4k2n",
        uid: uuidv4(),
        phase: "Running",
        ip: "10.244.1.20",
        qosClass: "Burstable",
        restartCount: 1,
        containers: JSON.stringify([
          {
            name: "collector",
            image: "telemetryflow/collector:1.5.0",
            ready: true,
            restartCount: 1,
          },
        ]),
        labels: JSON.stringify({
          app: "telemetryflow-collector",
          "pod-template-hash": "6c8b7a5d",
        }),
        annotations: JSON.stringify({}),
        conditions: JSON.stringify([{ type: "Ready", status: "True" }]),
      },
      // Monitoring pods
      {
        id: uuidv4(),
        clusterId,
        namespaceId: namespaceIds["monitoring"],
        name: "prometheus-server-0",
        uid: uuidv4(),
        phase: "Running",
        ip: "10.244.1.50",
        qosClass: "Burstable",
        restartCount: 0,
        containers: JSON.stringify([
          {
            name: "prometheus",
            image: "prom/prometheus:v2.48.0",
            ready: true,
            restartCount: 0,
          },
          {
            name: "configmap-reload",
            image: "configmap-reload:v0.9.0",
            ready: true,
            restartCount: 0,
          },
        ]),
        labels: JSON.stringify({
          app: "prometheus",
          "statefulset.kubernetes.io/pod-name": "prometheus-server-0",
        }),
        annotations: JSON.stringify({}),
        conditions: JSON.stringify([{ type: "Ready", status: "True" }]),
      },
      {
        id: uuidv4(),
        clusterId,
        namespaceId: namespaceIds["monitoring"],
        name: "grafana-5c8b9d7f-h2k4m",
        uid: uuidv4(),
        phase: "Running",
        ip: "10.244.2.55",
        qosClass: "Burstable",
        restartCount: 0,
        containers: JSON.stringify([
          {
            name: "grafana",
            image: "grafana/grafana:10.2.3",
            ready: true,
            restartCount: 0,
          },
        ]),
        labels: JSON.stringify({
          app: "grafana",
          "pod-template-hash": "5c8b9d7f",
        }),
        annotations: JSON.stringify({}),
        conditions: JSON.stringify([{ type: "Ready", status: "True" }]),
      },
      // A pod in pending state for demonstration
      {
        id: uuidv4(),
        clusterId,
        namespaceId: namespaceIds["telemetryflow"],
        name: "telemetryflow-worker-pending-abc123",
        uid: uuidv4(),
        phase: "Pending",
        ip: null,
        qosClass: "Burstable",
        restartCount: 0,
        containers: JSON.stringify([
          {
            name: "worker",
            image: "telemetryflow/worker:1.5.0",
            ready: false,
            restartCount: 0,
          },
        ]),
        labels: JSON.stringify({
          app: "telemetryflow-worker",
        }),
        annotations: JSON.stringify({}),
        conditions: JSON.stringify([
          { type: "PodScheduled", status: "False", reason: "Unschedulable" },
        ]),
      },
    ];

    for (const pod of pods) {
      const exists = await this.dataSource.query(
        `SELECT id FROM kubernetes_pods WHERE cluster_id = $1 AND name = $2`,
        [pod.clusterId, pod.name],
      );

      if (exists.length > 0) {
        this.logSkip(`    ⏭️  Pod "${pod.name}" already exists`);
        continue;
      }

      await this.dataSource.query(
        `INSERT INTO kubernetes_pods (
          id, cluster_id, namespace_id, name, uid, phase, ip, qos_class,
          restart_count, containers, labels, annotations, conditions,
          created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, NOW(), NOW())`,
        [
          pod.id,
          pod.clusterId,
          pod.namespaceId,
          pod.name,
          pod.uid,
          pod.phase,
          pod.ip,
          pod.qosClass,
          pod.restartCount,
          pod.containers,
          pod.labels,
          pod.annotations,
          pod.conditions,
        ],
      );

      this.logSuccess(`    ✅ Created pod: ${pod.name}`);
    }
  }

  private async seedDeployments(
    clusterId: string,
    namespaceIds: Record<string, string>,
    organizationId: string,
  ): Promise<void> {
    this.log("  🚀 Seeding Kubernetes deployments...");

    const tableExists = await this.dataSource.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_name = 'kubernetes_deployments'
      )
    `);

    if (!tableExists[0].exists) {
      this.log("    ℹ️  Kubernetes deployments table does not exist yet.");
      return;
    }

    const deployments = [
      {
        id: uuidv4(),
        clusterId,
        namespaceId: namespaceIds["telemetryflow"],
        organizationId,
        name: "telemetryflow-api",
        uid: uuidv4(),
        replicas: 3,
        readyReplicas: 3,
        availableReplicas: 3,
        unavailableReplicas: 0,
        updatedReplicas: 3,
        strategy: JSON.stringify({
          type: "RollingUpdate",
          rollingUpdate: { maxSurge: 1, maxUnavailable: 0 },
        }),
        containers: JSON.stringify([
          {
            name: "api",
            image: "telemetryflow/api:1.5.0",
            ports: [{ containerPort: 3000 }],
            resources: {
              requests: { cpu: "250m", memory: "512Mi" },
              limits: { cpu: "1000m", memory: "1Gi" },
            },
          },
        ]),
        labels: JSON.stringify({ app: "telemetryflow-api" }),
        annotations: JSON.stringify({
          "kubernetes.io/change-cause": "Image update to 1.5.0",
        }),
        selector: JSON.stringify({ app: "telemetryflow-api" }),
        conditions: JSON.stringify([
          {
            type: "Available",
            status: "True",
            reason: "MinimumReplicasAvailable",
          },
          {
            type: "Progressing",
            status: "True",
            reason: "NewReplicaSetAvailable",
          },
        ]),
        generation: 5,
        observedGeneration: 5,
      },
      {
        id: uuidv4(),
        clusterId,
        namespaceId: namespaceIds["telemetryflow"],
        organizationId,
        name: "telemetryflow-collector",
        uid: uuidv4(),
        replicas: 2,
        readyReplicas: 2,
        availableReplicas: 2,
        unavailableReplicas: 0,
        updatedReplicas: 2,
        strategy: JSON.stringify({
          type: "RollingUpdate",
          rollingUpdate: { maxSurge: 1, maxUnavailable: 1 },
        }),
        containers: JSON.stringify([
          {
            name: "collector",
            image: "telemetryflow/collector:1.5.0",
            ports: [{ containerPort: 4317 }, { containerPort: 4318 }],
            resources: {
              requests: { cpu: "500m", memory: "1Gi" },
              limits: { cpu: "2000m", memory: "4Gi" },
            },
          },
        ]),
        labels: JSON.stringify({ app: "telemetryflow-collector" }),
        annotations: JSON.stringify({}),
        selector: JSON.stringify({ app: "telemetryflow-collector" }),
        conditions: JSON.stringify([
          {
            type: "Available",
            status: "True",
            reason: "MinimumReplicasAvailable",
          },
        ]),
        generation: 3,
        observedGeneration: 3,
      },
      {
        id: uuidv4(),
        clusterId,
        namespaceId: namespaceIds["monitoring"],
        organizationId,
        name: "grafana",
        uid: uuidv4(),
        replicas: 1,
        readyReplicas: 1,
        availableReplicas: 1,
        unavailableReplicas: 0,
        updatedReplicas: 1,
        strategy: JSON.stringify({ type: "Recreate" }),
        containers: JSON.stringify([
          {
            name: "grafana",
            image: "grafana/grafana:10.2.3",
            ports: [{ containerPort: 3000 }],
            resources: {
              requests: { cpu: "100m", memory: "256Mi" },
              limits: { cpu: "500m", memory: "512Mi" },
            },
          },
        ]),
        labels: JSON.stringify({ app: "grafana" }),
        annotations: JSON.stringify({}),
        selector: JSON.stringify({ app: "grafana" }),
        conditions: JSON.stringify([
          {
            type: "Available",
            status: "True",
            reason: "MinimumReplicasAvailable",
          },
        ]),
        generation: 2,
        observedGeneration: 2,
      },
      {
        id: uuidv4(),
        clusterId,
        namespaceId: namespaceIds["ingress-nginx"],
        organizationId,
        name: "ingress-nginx-controller",
        uid: uuidv4(),
        replicas: 2,
        readyReplicas: 2,
        availableReplicas: 2,
        unavailableReplicas: 0,
        updatedReplicas: 2,
        strategy: JSON.stringify({
          type: "RollingUpdate",
          rollingUpdate: { maxSurge: 1, maxUnavailable: 1 },
        }),
        containers: JSON.stringify([
          {
            name: "controller",
            image: "registry.k8s.io/ingress-nginx/controller:v1.9.5",
            ports: [{ containerPort: 80 }, { containerPort: 443 }],
          },
        ]),
        labels: JSON.stringify({ "app.kubernetes.io/name": "ingress-nginx" }),
        annotations: JSON.stringify({}),
        selector: JSON.stringify({ "app.kubernetes.io/name": "ingress-nginx" }),
        conditions: JSON.stringify([
          {
            type: "Available",
            status: "True",
            reason: "MinimumReplicasAvailable",
          },
        ]),
        generation: 1,
        observedGeneration: 1,
      },
    ];

    for (const deployment of deployments) {
      const exists = await this.dataSource.query(
        `SELECT id FROM kubernetes_deployments WHERE cluster_id = $1 AND name = $2 AND namespace_id = $3`,
        [deployment.clusterId, deployment.name, deployment.namespaceId],
      );

      if (exists.length > 0) {
        this.logSkip(`    ⏭️  Deployment "${deployment.name}" already exists`);
        continue;
      }

      await this.dataSource.query(
        `INSERT INTO kubernetes_deployments (
          id, cluster_id, namespace_id, organization_id, name, uid,
          replicas, ready_replicas, available_replicas, unavailable_replicas, updated_replicas,
          strategy, containers, labels, annotations, selector, conditions,
          generation, observed_generation, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, NOW(), NOW())`,
        [
          deployment.id,
          deployment.clusterId,
          deployment.namespaceId,
          deployment.organizationId,
          deployment.name,
          deployment.uid,
          deployment.replicas,
          deployment.readyReplicas,
          deployment.availableReplicas,
          deployment.unavailableReplicas,
          deployment.updatedReplicas,
          deployment.strategy,
          deployment.containers,
          deployment.labels,
          deployment.annotations,
          deployment.selector,
          deployment.conditions,
          deployment.generation,
          deployment.observedGeneration,
        ],
      );

      this.logSuccess(`    ✅ Created deployment: ${deployment.name}`);
    }
  }

  private async seedServices(
    clusterId: string,
    organizationId: string,
  ): Promise<void> {
    this.log("  🌐 Seeding Kubernetes services...");

    const tableExists = await this.dataSource.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_name = 'kubernetes_services'
      )
    `);

    if (!tableExists[0].exists) {
      this.log("    ℹ️  Kubernetes services table does not exist yet.");
      return;
    }

    const services = [
      {
        id: uuidv4(), clusterId, organizationId,
        name: "telemetryflow-api", namespace: "telemetryflow",
        type: "ClusterIP", clusterIp: "10.96.100.10", endpointCount: 3,
        labels: JSON.stringify({ app: "telemetryflow-api" }),
      },
      {
        id: uuidv4(), clusterId, organizationId,
        name: "telemetryflow-collector", namespace: "telemetryflow",
        type: "ClusterIP", clusterIp: "10.96.100.11", endpointCount: 2,
        labels: JSON.stringify({ app: "telemetryflow-collector" }),
      },
      {
        id: uuidv4(), clusterId, organizationId,
        name: "prometheus-server", namespace: "monitoring",
        type: "ClusterIP", clusterIp: "10.96.200.10", endpointCount: 1,
        labels: JSON.stringify({ app: "prometheus" }),
      },
      {
        id: uuidv4(), clusterId, organizationId,
        name: "grafana", namespace: "monitoring",
        type: "ClusterIP", clusterIp: "10.96.200.11", endpointCount: 1,
        labels: JSON.stringify({ app: "grafana" }),
      },
      {
        id: uuidv4(), clusterId, organizationId,
        name: "ingress-nginx-controller", namespace: "ingress-nginx",
        type: "LoadBalancer", clusterIp: "10.96.50.10", endpointCount: 2,
        labels: JSON.stringify({ "app.kubernetes.io/name": "ingress-nginx" }),
      },
      {
        id: uuidv4(), clusterId, organizationId,
        name: "telemetryflow-api-grpc", namespace: "telemetryflow",
        type: "ClusterIP", clusterIp: "10.96.100.12", endpointCount: 3,
        labels: JSON.stringify({ app: "telemetryflow-api", protocol: "grpc" }),
      },
      {
        id: uuidv4(), clusterId, organizationId,
        name: "redis", namespace: "telemetryflow",
        type: "ClusterIP", clusterIp: "10.96.100.20", endpointCount: 1,
        labels: JSON.stringify({ app: "redis", role: "cache" }),
      },
      {
        id: uuidv4(), clusterId, organizationId,
        name: "postgresql", namespace: "telemetryflow",
        type: "ClusterIP", clusterIp: "10.96.100.21", endpointCount: 1,
        labels: JSON.stringify({ app: "postgresql", role: "database" }),
      },
    ];

    for (const svc of services) {
      const exists = await this.dataSource.query(
        `SELECT id FROM kubernetes_services WHERE cluster_id = $1 AND name = $2 AND namespace = $3`,
        [svc.clusterId, svc.name, svc.namespace],
      );

      if (exists.length > 0) {
        this.logSkip(`    ⏭️  Service "${svc.name}" already exists`);
        continue;
      }

      await this.dataSource.query(
        `INSERT INTO kubernetes_services (
          id, cluster_id, organization_id, name, namespace, type,
          cluster_ip, endpoint_count, labels, annotations, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW(), NOW())`,
        [
          svc.id, svc.clusterId, svc.organizationId,
          svc.name, svc.namespace, svc.type,
          svc.clusterIp, svc.endpointCount, svc.labels, '{}',
        ],
      );

      this.logSuccess(`    ✅ Created service: ${svc.name}`);
    }
  }
}

/**
 * Traffic Sources Seed: one detected-source row per cluster for the Traffic
 * Analysis "Sources" panel (k8s_traffic_sources). Gated with the clusters seed.
 */
export class K8sTrafficSourcesSeed extends BaseSeed {
  name = "K8sTrafficSourcesSeed";
  moduleName = "monitoring-kubernetes";
  order = 2;

  async run(dataSource: DataSource): Promise<void> {
    const demoSeeding =
      process.env.TELEMETRYFLOW_USE_MOCK === "true" ||
      (process.env.SEED_DEMO_DATA || "false").toLowerCase() === "true";
    if (!demoSeeding) {
      this.log(
        "  ⏭️  K8s traffic sources skipped (set TELEMETRYFLOW_USE_MOCK=true or SEED_DEMO_DATA=true).",
      );
      return;
    }

    const tableExists = await dataSource.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables WHERE table_name = 'k8s_traffic_sources'
      )
    `);
    if (!tableExists[0].exists) {
      this.log("  ℹ️  k8s_traffic_sources table does not exist yet. Run migrations first.");
      return;
    }

    const clusters = await dataSource.query(
      `SELECT c.id, c.name, c.organization_id
         FROM kubernetes_clusters c
         JOIN organizations o ON o.organization_id = c.organization_id
        WHERE o.code = 'TELEMETRIDATA' AND c.deleted_at IS NULL
        ORDER BY c.created_at ASC`,
    );
    if (!clusters.length) {
      this.log("  ⚠️  No clusters found for traffic sources. Skipping.");
      return;
    }

    const detected = JSON.stringify([
      { name: "Hubble", status: "active", version: "1.15.3", native: true, message: "Cilium Hubble flow visibility enabled" },
      { name: "Istio", status: "inactive", version: "1.21.0", native: false, message: "Sidecar mesh present but telemetry disabled" },
    ]);
    const notDetected = JSON.stringify(["Caretta", "Retina"]);
    const recommended = JSON.stringify({
      name: "Hubble",
      reason: "Best-fit L3/L4/L7 flow source for this cluster",
      installCommand: "cilium hubble enable",
      docsUrl: "https://docs.cilium.io/en/stable/observability/hubble/",
    });

    for (const c of clusters) {
      const exists = await dataSource.query(
        `SELECT id FROM k8s_traffic_sources WHERE organization_id = $1 AND cluster_id = $2`,
        [c.organization_id, c.id],
      );
      if (exists.length > 0) {
        this.logSkip(`  ⏭️  Traffic sources for cluster "${c.name}" already exist`);
        continue;
      }
      await dataSource.query(
        `INSERT INTO k8s_traffic_sources (
           organization_id, cluster_id, active, detected, not_detected, recommended,
           cluster_info, created_at, updated_at
         ) VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, $6::jsonb, $7::jsonb, NOW(), NOW())`,
        [
          c.organization_id,
          c.id,
          "Hubble",
          detected,
          notDetected,
          recommended,
          JSON.stringify({ cni: "cilium", meshEnabled: true }),
        ],
      );
      this.logSuccess(`  ✅ Seeded traffic sources for cluster: ${c.name}`);
    }
  }
}

/**
 * Helm Releases Seed: demo releases per cluster for the Helm Releases page
 * (k8s_helm_releases). Gated with the clusters seed.
 */
export class K8sHelmReleasesSeed extends BaseSeed {
  name = "K8sHelmReleasesSeed";
  moduleName = "monitoring-kubernetes";
  order = 3;

  async run(dataSource: DataSource): Promise<void> {
    if (!isDemoSeeding()) {
      this.log("  ⏭️  K8s helm releases skipped (set TELEMETRYFLOW_USE_MOCK=true or SEED_DEMO_DATA=true).");
      return;
    }
    if (!(await tableExists(dataSource, "k8s_helm_releases"))) {
      this.log("  ℹ️  k8s_helm_releases table missing. Run migrations first.");
      return;
    }
    const clusters = await demoClusters(dataSource);
    if (!clusters.length) return this.log("  ⚠️  No clusters for helm releases.");

    const now = Date.now();
    const H = 3600000;
    const releases = [
      ["redis", "cache", "redis", "18.6.1", "7.2.4", "deployed", 3, now - H, "Deployed cleanly"],
      ["nginx-ingress", "ingress-nginx", "nginx-ingress", "4.8.3", "1.9.0", "deployed", 5, now - 2 * H, "Ingress controller healthy"],
      ["cert-manager", "cert-manager", "cert-manager", "1.13.2", "1.13.2", "deployed", 2, now - 24 * H, "All CRDs ready"],
      ["prometheus", "monitoring", "prometheus", "25.8.0", "2.47.0", "deployed", 7, now - 48 * H, "Retention set to 15d"],
      ["grafana", "monitoring", "grafana", "7.3.7", "10.2.0", "deployed", 4, now - 72 * H, "Dashboards provisioned"],
      ["api-gateway", "production", "api-gateway", "2.4.1", "1.18.0", "failed", 6, now - H / 2, "Hook post-install failed: timeout"],
      ["jaeger", "tracing", "jaeger", "3.1.2", "1.50.0", "pending", 1, now - H / 6, "Upgrade in progress"],
      ["elasticsearch", "logging", "elasticsearch", "19.10.2", "8.11.0", "deployed", 9, now - 96 * H, "Cluster green"],
    ];

    let n = 0;
    for (const c of clusters) {
      for (const [name, ns, chart, version, appVersion, status, revision, updated, notes] of releases) {
        await dataSource.query(
          `INSERT INTO k8s_helm_releases
             (organization_id, cluster_id, name, namespace, chart, version, app_version, status, revision, notes, updated_at_helm, created_at, updated_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,to_timestamp($11::double precision/1000), NOW(), NOW())
           ON CONFLICT (cluster_id, namespace, name) DO NOTHING`,
          [c.organization_id, c.id, name, ns, chart, version, appVersion, status, revision, notes, updated],
        );
        n++;
      }
    }
    this.logSuccess(`  ✅ Seeded helm releases for ${clusters.length} clusters (${n} rows)`);
  }
}

/**
 * Network Policies Seed: demo policies per cluster for the Network Policy page
 * (k8s_network_policies). Mirrors the NetworkPolicy nodes in the topology graph.
 */
export class K8sNetworkPoliciesSeed extends BaseSeed {
  name = "K8sNetworkPoliciesSeed";
  moduleName = "monitoring-kubernetes";
  order = 4;

  async run(dataSource: DataSource): Promise<void> {
    if (!isDemoSeeding()) {
      this.log("  ⏭️  K8s network policies skipped (set TELEMETRYFLOW_USE_MOCK=true or SEED_DEMO_DATA=true).");
      return;
    }
    if (!(await tableExists(dataSource, "k8s_network_policies"))) {
      this.log("  ℹ️  k8s_network_policies table missing. Run migrations first.");
      return;
    }
    const clusters = await demoClusters(dataSource);
    if (!clusters.length) return this.log("  ⚠️  No clusters for network policies.");

    // name, namespace, podSelector, policyTypes, ingress, egress, status
    const policies: Array<[string, string, string, string, number, number, string]> = [
      ["production-default-deny", "production", "app: *", "Ingress,Egress", 0, 0, "active"],
      ["allow-api-gateway", "production", "app: api-gateway", "Ingress", 2, 0, "active"],
      ["allow-user-service", "production", "app: user-service", "Ingress,Egress", 1, 1, "active"],
      ["monitoring-default-deny", "monitoring", "app: *", "Ingress,Egress", 0, 0, "active"],
      ["allow-prometheus-scrape", "monitoring", "app: prometheus", "Egress", 0, 3, "active"],
      ["kube-system-default-deny", "kube-system", "app: *", "Ingress", 0, 0, "inactive"],
      ["ingress-nginx-default-deny", "ingress-nginx", "app: *", "Ingress,Egress", 1, 1, "active"],
    ];

    let n = 0;
    for (const c of clusters) {
      for (const [name, ns, sel, types, ing, egr, status] of policies) {
        await dataSource.query(
          `INSERT INTO k8s_network_policies
             (organization_id, cluster_id, name, namespace, pod_selector, policy_types, ingress_rules, egress_rules, status, spec, created_at, updated_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb, NOW(), NOW())
           ON CONFLICT (cluster_id, namespace, name) DO NOTHING`,
          [c.organization_id, c.id, name, ns, sel, types, ing, egr, status,
            JSON.stringify({ podSelector: sel, policyTypes: types.split(","), ingressRules: ing, egressRules: egr })],
        );
        n++;
      }
    }
    this.logSuccess(`  ✅ Seeded network policies for ${clusters.length} clusters (${n} rows)`);
  }
}

export const KubernetesSeeds = [
  KubernetesClustersSeed,
  K8sTrafficSourcesSeed,
  K8sHelmReleasesSeed,
  K8sNetworkPoliciesSeed,
];

// ── Shared seed helpers ──────────────────────────────────────────────────────
function isDemoSeeding(): boolean {
  return (
    process.env.TELEMETRYFLOW_USE_MOCK === "true" ||
    (process.env.SEED_DEMO_DATA || "false").toLowerCase() === "true"
  );
}
async function tableExists(ds: DataSource, table: string): Promise<boolean> {
  const r = await ds.query(
    `SELECT EXISTS (SELECT FROM information_schema.tables WHERE table_name = $1)`,
    [table],
  );
  return !!r[0]?.exists;
}
async function demoClusters(
  ds: DataSource,
): Promise<Array<{ id: string; name: string; organization_id: string }>> {
  return ds.query(
    `SELECT c.id, c.name, c.organization_id
       FROM kubernetes_clusters c
       JOIN organizations o ON o.organization_id = c.organization_id
      WHERE o.code = 'TELEMETRIDATA' AND c.deleted_at IS NULL
      ORDER BY c.created_at ASC`,
  );
}

export const KubernetesSeedConfig = {
  moduleName: "monitoring-kubernetes",
  database: "postgres" as const,
  seeds: KubernetesSeeds,
};

export async function runKubernetesSeeds(
  dataSource: DataSource,
): Promise<void> {
  new Logger("KubernetesSeeds").log("\n========================================");
  new Logger("KubernetesSeeds").log("☸️  Running Kubernetes Seeds");
  new Logger("KubernetesSeeds").log("========================================\n");

  for (const SeedClass of KubernetesSeeds) {
    const seed = new SeedClass();
    await seed.run(dataSource);
  }

  new Logger("KubernetesSeeds").log("\n========================================");
  new Logger("KubernetesSeeds").log("✅ Kubernetes Seeds Complete");
  new Logger("KubernetesSeeds").log("========================================\n");
}
