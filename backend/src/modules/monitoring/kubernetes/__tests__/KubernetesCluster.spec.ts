import { KubernetesCluster } from '../domain/aggregates/KubernetesCluster';
import { ClusterId } from '../domain/value-objects/ClusterId';
import { K8sProvider } from '../domain/value-objects/K8sProvider';
import { ClusterStatusEnum } from '../domain/value-objects/K8sStatus';

describe('KubernetesCluster', () => {
  const mockOrganizationId = '123e4567-e89b-12d3-a456-426614174000';
  const mockWorkspaceId = '123e4567-e89b-12d3-a456-426614174001';

  describe('create', () => {
    it('should create a new KubernetesCluster', () => {
      const cluster = KubernetesCluster.create({
        name: 'test-cluster',
        displayName: 'Test Kubernetes Cluster',
        apiServerUrl: 'https://k8s.telemetryflow.id:6443',
        version: '1.28.0',
        provider: 'eks',
        region: 'us-east-1',
        labels: {},
        annotations: {},
        organizationId: mockOrganizationId,
        workspaceId: mockWorkspaceId,
        tenantId: undefined,
      });

      expect(cluster).toBeDefined();
      expect(cluster.getName()).toBe('test-cluster');
      expect(cluster.getDisplayName()).toBe('Test Kubernetes Cluster');
      expect(cluster.getApiServerUrl()).toBe('https://k8s.telemetryflow.id:6443');
      expect(cluster.getVersion()).toBe('1.28.0');
      expect(cluster.getProvider().toString()).toBe('eks');
      expect(cluster.getRegion()).toBe('us-east-1');
      expect(cluster.getStatus().toString()).toBe('unknown');
      expect(cluster.getOrganizationId()).toBe(mockOrganizationId);
      expect(cluster.getWorkspaceId()).toBe(mockWorkspaceId);
    });

    it('should generate a valid ClusterId', () => {
      const cluster = KubernetesCluster.create({
        name: 'prod-cluster',
        displayName: 'Production Cluster',
        apiServerUrl: 'https://prod-k8s.telemetryflow.id:6443',
        version: '1.28.0',
        provider: 'gke',
        region: 'us-central1',
        labels: {},
        annotations: {},
        organizationId: mockOrganizationId,
        workspaceId: mockWorkspaceId,
        tenantId: undefined,
      });

      expect(cluster.getId()).toBeDefined();
      expect(cluster.getId().getValue()).toBeTruthy();
      expect(typeof cluster.getId().getValue()).toBe('string');
    });

    it('should have empty domainEvents on creation', () => {
      const cluster = KubernetesCluster.create({
        name: 'dev-cluster',
        displayName: 'Development Cluster',
        apiServerUrl: 'https://dev-k8s.telemetryflow.id:6443',
        version: '1.28.0',
        provider: 'k3s',
        region: 'local',
        labels: { environment: 'development' },
        annotations: {},
        organizationId: mockOrganizationId,
        workspaceId: mockWorkspaceId,
        tenantId: undefined,
      });

      expect(cluster.domainEvents).toBeDefined();
      expect(cluster.domainEvents.length).toBe(0);
    });

    it('should initialize with zero counts', () => {
      const cluster = KubernetesCluster.create({
        name: 'new-cluster',
        displayName: 'New Cluster',
        apiServerUrl: 'https://new-k8s.telemetryflow.id:6443',
        version: '1.28.0',
        provider: 'eks',
        region: 'eu-west-1',
        labels: {},
        annotations: {},
        organizationId: mockOrganizationId,
        workspaceId: mockWorkspaceId,
        tenantId: undefined,
      });

      expect(cluster.getNodeCount()).toBe(0);
      expect(cluster.getPodCount()).toBe(0);
      expect(cluster.getNamespaceCount()).toBe(0);
    });
  });

  describe('update', () => {
    it('should update cluster properties', () => {
      const cluster = KubernetesCluster.create({
        name: 'test-cluster',
        displayName: 'Test Cluster',
        apiServerUrl: 'https://k8s.telemetryflow.id:6443',
        version: '1.27.0',
        provider: 'eks',
        region: 'us-east-1',
        labels: {},
        annotations: {},
        organizationId: mockOrganizationId,
        workspaceId: mockWorkspaceId,
        tenantId: undefined,
      });

      cluster.update({
        displayName: 'Updated Cluster Name',
        version: '1.28.0',
      });
      cluster.updateStatus(ClusterStatusEnum.CONNECTED);

      expect(cluster.getDisplayName()).toBe('Updated Cluster Name');
      expect(cluster.getVersion()).toBe('1.28.0');
      expect(cluster.getStatus().toString()).toBe(ClusterStatusEnum.CONNECTED);
    });

    it('should update counts', () => {
      const cluster = KubernetesCluster.create({
        name: 'test-cluster',
        displayName: 'Test Cluster',
        apiServerUrl: 'https://k8s.telemetryflow.id:6443',
        version: '1.28.0',
        provider: 'eks',
        region: 'us-east-1',
        labels: {},
        annotations: {},
        organizationId: mockOrganizationId,
        workspaceId: mockWorkspaceId,
        tenantId: undefined,
      });

      cluster.updateCounts(3, 50, 10);

      expect(cluster.getNodeCount()).toBe(3);
      expect(cluster.getPodCount()).toBe(50);
      expect(cluster.getNamespaceCount()).toBe(10);
    });

    it('should update labels and annotations', () => {
      const cluster = KubernetesCluster.create({
        name: 'test-cluster',
        displayName: 'Test Cluster',
        apiServerUrl: 'https://k8s.telemetryflow.id:6443',
        version: '1.28.0',
        provider: 'eks',
        region: 'us-east-1',
        labels: {},
        annotations: {},
        organizationId: mockOrganizationId,
        workspaceId: mockWorkspaceId,
        tenantId: undefined,
      });

      const newLabels = { environment: 'production', team: 'platform' };
      const newAnnotations = { description: 'Production K8s cluster' };

      cluster.update({
        labels: newLabels,
        annotations: newAnnotations,
      });

      expect(cluster.getLabels()).toEqual(newLabels);
      expect(cluster.getAnnotations()).toEqual(newAnnotations);
    });
  });

  describe('delete', () => {
    it('should set deletedAt timestamp', () => {
      const cluster = KubernetesCluster.create({
        name: 'test-cluster',
        displayName: 'Test Cluster',
        apiServerUrl: 'https://k8s.telemetryflow.id:6443',
        version: '1.28.0',
        provider: 'eks',
        region: 'us-east-1',
        labels: {},
        annotations: {},
        organizationId: mockOrganizationId,
        workspaceId: mockWorkspaceId,
        tenantId: undefined,
      });

      cluster.delete();

      expect(cluster.getDeletedAt()).toBeDefined();
    });

    it('should not emit domain events on delete', () => {
      const cluster = KubernetesCluster.create({
        name: 'test-cluster',
        displayName: 'Test Cluster',
        apiServerUrl: 'https://k8s.telemetryflow.id:6443',
        version: '1.28.0',
        provider: 'eks',
        region: 'us-east-1',
        labels: {},
        annotations: {},
        organizationId: mockOrganizationId,
        workspaceId: mockWorkspaceId,
        tenantId: undefined,
      });

      cluster.clearEvents();
      cluster.delete();

      expect(cluster.domainEvents.length).toBe(0);
      expect(cluster.getDeletedAt()).toBeDefined();
    });
  });

  describe('providers', () => {
    it('should support various Kubernetes providers', () => {
      const providers = ['eks', 'gke', 'aks', 'self-managed', 'k3s', 'kind'];

      for (const provider of providers) {
        const cluster = KubernetesCluster.create({
          name: `${provider}-cluster`,
          displayName: `${provider.toUpperCase()} Cluster`,
          apiServerUrl: `https://${provider}-k8s.telemetryflow.id:6443`,
          version: '1.28.0',
          provider,
          region: 'us-east-1',
          labels: {},
          annotations: {},
          organizationId: mockOrganizationId,
          workspaceId: mockWorkspaceId,
          tenantId: undefined,
        });

        expect(cluster.getProvider().toString()).toBe(provider);
      }
    });
  });

  describe('status transitions', () => {
    it('should track status changes', () => {
      const cluster = KubernetesCluster.create({
        name: 'test-cluster',
        displayName: 'Test Cluster',
        apiServerUrl: 'https://k8s.telemetryflow.id:6443',
        version: '1.28.0',
        provider: 'eks',
        region: 'us-east-1',
        labels: {},
        annotations: {},
        organizationId: mockOrganizationId,
        workspaceId: mockWorkspaceId,
        tenantId: undefined,
      });

      expect(cluster.getStatus().toString()).toBe('unknown');

      cluster.updateStatus(ClusterStatusEnum.CONNECTED);
      expect(cluster.getStatus().toString()).toBe(ClusterStatusEnum.CONNECTED);

      cluster.updateStatus(ClusterStatusEnum.ERROR);
      expect(cluster.getStatus().toString()).toBe(ClusterStatusEnum.ERROR);

      cluster.delete();
      expect(cluster.getDeletedAt()).toBeDefined();
    });
  });
});

describe('K8sProvider.isManaged()', () => {
  const managedProviders = ['eks', 'gke', 'aks', 'ack', 'cce'];
  const unmanagedProviders = [
    'self-managed',
    'k3s',
    'kind',
    'minikube',
    'rancher',
    'openshift',
    'okd',
    'microshift',
    'kubesphere',
    'other',
  ];

  it.each(managedProviders)('should return true for managed provider: %s', (provider) => {
    const k8sProvider = K8sProvider.create(provider);
    expect(k8sProvider.isManaged()).toBe(true);
  });

  it.each(unmanagedProviders)('should return false for unmanaged provider: %s', (provider) => {
    const k8sProvider = K8sProvider.create(provider);
    expect(k8sProvider.isManaged()).toBe(false);
  });
});
