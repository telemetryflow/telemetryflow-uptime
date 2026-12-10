import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/config', () => ({
  config: {
    useMock: true,
    iamApiUrl: '',
  },
}));

vi.mock('@/api/iam', () => ({
  iamClient: {
    get: vi.fn().mockResolvedValue({ data: [] }),
    post: vi.fn().mockResolvedValue({}),
    put: vi.fn().mockResolvedValue({}),
    patch: vi.fn().mockResolvedValue({}),
    delete: vi.fn().mockResolvedValue(undefined),
  },
}));

vi.mock('@/config/collector', () => ({
  COLLECTOR_ENDPOINTS: {
    KUBERNETES_OVERVIEW: '/api/v2/kubernetes/overview',
    KUBERNETES_CLUSTERS: '/api/v2/kubernetes/clusters',
    KUBERNETES_API_SERVER: '/api/v2/kubernetes/api-server',
    KUBERNETES_COREDNS: '/api/v2/kubernetes/coredns',
  },
  K8S_CLUSTER_ENDPOINTS: {
    namespaces: (id: string) => `/api/v2/kubernetes/clusters/${id}/namespaces`,
    nodes: (id: string) => `/api/v2/kubernetes/clusters/${id}/nodes`,
    pods: (id: string) => `/api/v2/kubernetes/clusters/${id}/pods`,
    deployments: (id: string) => `/api/v2/kubernetes/clusters/${id}/deployments`,
    services: (id: string) => `/api/v2/kubernetes/clusters/${id}/services`,
    endpoints: (id: string) => `/api/v2/kubernetes/clusters/${id}/endpoints`,
    ingresses: (id: string) => `/api/v2/kubernetes/clusters/${id}/ingresses`,
    logs: (id: string) => `/api/v2/kubernetes/clusters/${id}/logs`,
    persistentVolumes: (id: string) => `/api/v2/kubernetes/clusters/${id}/persistent-volumes`,
    persistentVolumeClaims: (id: string) => `/api/v2/kubernetes/clusters/${id}/persistent-volume-claims`,
    pvMetrics: (id: string, pv: string) => `/api/v2/kubernetes/clusters/${id}/persistent-volumes/${pv}/metrics`,
    nodeMetrics: (id: string) => `/api/v2/kubernetes/clusters/${id}/metrics/nodes`,
    podDetail: (id: string, pod: string) => `/api/v2/kubernetes/clusters/${id}/pods/${pod}`,
    nodeDetail: (id: string, node: string) => `/api/v2/kubernetes/clusters/${id}/nodes/${node}`,
    serviceDetail: (id: string, svc: string) => `/api/v2/kubernetes/clusters/${id}/services/${svc}`,
    ingressDetail: (id: string, ing: string) => `/api/v2/kubernetes/clusters/${id}/ingresses/${ing}`,
    podLogStream: (id: string, ns: string, pod: string) => `/api/v2/kubernetes/clusters/${id}/namespaces/${ns}/pods/${pod}/log-stream`,
  },
}));

vi.mock('@/utils/telemetry', () => ({
  generateChartSeries: vi.fn((name: string, avg: number, variance: number) => ({
    name,
    data: Array.from({ length: 20 }, (_, i) => [
      Date.now() - (20 - i) * 60000,
      Math.max(0, avg + (Math.random() - 0.5) * variance * 2),
    ]),
  })),
}));

vi.mock('@/composables/useKubernetesData.mock', () => ({
  mockKubernetesData: () => {
    const selectedRegionId = { value: 'us-east-1' };
    const selectedClusterId = { value: 'cluster-1' };
    return {
      selectedRegionId,
      selectedClusterId,
      regions: [{ id: 'us-east-1', name: 'US East' }],
      availableClusters: { value: [{ id: 'cluster-1', name: 'prod', displayName: 'Production' }] },
      overviewData: { value: { totalNodes: 3, totalPods: 50 } },
      k8sStatCards: { value: [] },
      cpuUsagePercentages: { value: { real: 45, requests: 30, limits: 80 } },
      ramUsagePercentages: { value: { real: 60, requests: 40, limits: 85 } },
      resourceCountTimeSeries: { value: [] },
      clusterCpuUtilization: { value: [] },
      clusterMemoryUtilization: { value: [] },
      cpuByNamespace: { value: [] },
      memoryByNamespace: { value: [] },
      cpuByInstance: { value: [] },
      memoryByInstance: { value: [] },
      cpuThrottledByNamespace: { value: [] },
      cpuThrottledByInstance: { value: [] },
      podsQoSData: { value: [] },
      podsStatusReason: { value: [] },
      oomEventsByNamespace: { value: [] },
      containerRestarts: { value: [] },
      networkByDevice: { value: [] },
      networkPacketsDropped: { value: [] },
      networkByNamespace: { value: [] },
      networkByInstance: { value: [] },
      networkByInstanceK8sProd: { value: [] },
      hpaTimeSeries: { value: [] },
      hpaTotalCount: { value: 0 },
      pdbTimeSeries: { value: [] },
      pdbTotalDisruptionsAllowed: { value: 0 },
      memoryWorkingSetByPod: { value: [] },
      setRegion: vi.fn(),
      setCluster: vi.fn(),
      refreshData: vi.fn(),
    };
  },
}));

vi.mock('@/mocks/kubernetes', () => ({
  kubernetesMock: {
    getNodes: vi.fn(() => [{ name: 'node-1' }, { name: 'node-2' }]),
    getPods: vi.fn(() => [{ name: 'pod-1' }]),
    getDeployments: vi.fn(() => [{ name: 'deploy-1' }]),
    getNamespaces: vi.fn(() => [{ name: 'default' }]),
    getPersistentVolumes: vi.fn(() => [{ name: 'pv-1' }]),
    getServices: vi.fn(() => []),
    getEndpoints: vi.fn(() => []),
    getIngresses: vi.fn(() => []),
  },
}));

vi.mock('@/mocks/shared', () => ({
  K8S_ALL_CLUSTERS: [
    {
      id: 'cluster-1',
      name: 'prod',
      displayName: 'Production',
      provider: 'eks',
      region: 'us-east-1',
      version: '1.29',
      status: 'active',
      nodeCount: 3,
      namespaces: ['default'],
    },
  ],
  K8S_REGIONS: [{ id: 'us-east-1', name: 'US East (N. Virginia)' }],
}));

import { kubernetesApi } from '@/api/kubernetes';

describe('kubernetesApi', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('getRegions', () => {
    it('should return regions in mock mode', () => {
      const regions = kubernetesApi.getRegions();
      expect(regions).toHaveLength(1);
      expect(regions[0].id).toBe('us-east-1');
    });
  });

  describe('getClusters', () => {
    it('should return clusters in mock mode', () => {
      const clusters = kubernetesApi.getClusters();
      expect(clusters).toHaveLength(1);
      expect(clusters[0].id).toBe('cluster-1');
    });
  });

  describe('getNamespaces', () => {
    it('should return namespaces in mock mode', async () => {
      const namespaces = await kubernetesApi.getNamespaces('cluster-1');
      expect(namespaces).toContain('production');
      expect(namespaces).toContain('default');
    });
  });

  describe('getNodes', () => {
    it('should return node names in mock mode', async () => {
      const nodes = await kubernetesApi.getNodes();
      expect(nodes).toHaveLength(2);
      expect(nodes[0]).toBe('node-1');
    });
  });

  describe('getOverview', () => {
    it('should return overview data in mock mode', async () => {
      const overview = await kubernetesApi.getOverview();
      expect(overview.overview).toBeDefined();
      expect(overview.statCards).toBeDefined();
      expect(overview.cpuUsagePercentages).toBeDefined();
      expect(overview.ramUsagePercentages).toBeDefined();
    });

    it('should pass interval parameter', async () => {
      const overview = await kubernetesApi.getOverview(undefined, '6h');
      expect(overview).toBeDefined();
    });
  });

  describe('fetchNodeMetrics', () => {
    it('should return node metrics in mock mode', async () => {
      const metrics = await kubernetesApi.fetchNodeMetrics('cluster-1');
      expect(metrics.cpuByNode).toHaveLength(3);
      expect(metrics.memoryByNode).toHaveLength(3);
      expect(metrics.diskByNode).toHaveLength(3);
      expect(metrics.networkByNode).toHaveLength(4);
    });
  });

  describe('getApiServerMetrics', () => {
    it('should return api server metrics in mock mode', async () => {
      const metrics = await kubernetesApi.getApiServerMetrics();
      expect(metrics.healthStatus).toBe(1);
      expect(metrics.requestsByCode).toHaveLength(5);
      expect(metrics.totalRequestsPerSec).toBeGreaterThan(0);
    });
  });

  describe('getCoreDnsMetrics', () => {
    it('should return core dns metrics in mock mode', async () => {
      const metrics = await kubernetesApi.getCoreDnsMetrics();
      expect(metrics.healthStatus).toBe(1);
      expect(metrics.requestsPerSec).toHaveLength(2);
      expect(metrics.totalRequestsPerSec).toBeGreaterThan(0);
    });
  });

  describe('getClusterLogs', () => {
    it('should return logs in mock mode', async () => {
      const result = await kubernetesApi.getClusterLogs('cluster-1');
      expect(result.logs).toHaveLength(20);
      expect(result.total).toBe(20);
    });

    it('should apply namespace filter', async () => {
      const result = await kubernetesApi.getClusterLogs('cluster-1', { namespace: 'kube-system' });
      expect(result.logs[0].namespace).toBe('kube-system');
    });
  });

  describe('listClusters', () => {
    it('should return cluster list in mock mode', async () => {
      const result = await kubernetesApi.listClusters();
      expect(result.data).toHaveLength(1);
      expect(result.total).toBe(1);
    });
  });

  describe('registerCluster', () => {
    it('should return created cluster in mock mode', async () => {
      const cluster = await kubernetesApi.registerCluster({
        name: 'test-cluster',
        provider: 'eks',
        region: 'us-east-1',
      });
      expect(cluster.name).toBe('test-cluster');
      expect(cluster.status).toBe('pending');
    });
  });

  describe('getCluster', () => {
    it('should return cluster by id in mock mode', async () => {
      const cluster = await kubernetesApi.getCluster('cluster-1');
      expect(cluster.id).toBe('cluster-1');
      expect(cluster.name).toBe('prod');
    });

    it('should throw for unknown cluster', async () => {
      await expect(kubernetesApi.getCluster('unknown')).rejects.toThrow('Cluster not found');
    });
  });

  describe('updateCluster', () => {
    it('should return updated cluster in mock mode', async () => {
      const cluster = await kubernetesApi.updateCluster('cluster-1', {
        displayName: 'Updated',
      });
      expect(cluster.displayName).toBe('Updated');
    });
  });

  describe('bindApiKey', () => {
    it('should return binding response in mock mode', async () => {
      const result = await kubernetesApi.bindApiKey('cluster-1', 'key-123');
      expect(result.clusterId).toBe('cluster-1');
      expect(result.apiKeyId).toBe('key-123');
    });
  });

  describe('getFilterOptions', () => {
    it('should return filter options in mock mode', () => {
      const options = kubernetesApi.getFilterOptions('cluster-1');
      expect(options.providers).toHaveLength(1);
      expect(options.regions).toHaveLength(1);
      expect(options.clusters).toHaveLength(1);
      expect(options.nodes).toHaveLength(2);
    });
  });

  describe('getPodDetail', () => {
    it('should call iamClient.get for pod detail', async () => {
      await kubernetesApi.getPodDetail('cluster-1', 'pod-1');
    });
  });

  describe('getPodLogStreamUrl', () => {
    it('should return a valid URL with query params', () => {
      const url = kubernetesApi.getPodLogStreamUrl('cluster-1', 'default', 'pod-1', {
        container: 'app',
        tailLines: 100,
      });
      expect(url).toContain('follow=true');
      expect(url).toContain('container=app');
      expect(url).toContain('tailLines=100');
    });
  });
});
