/**
 * infrastructure-queries.types.ts is a pure interface file (no runtime behaviour).
 * Tests verify structural conformance: objects satisfying each interface
 * hold their fields with expected types and optional semantics.
 */
import type {
  AgentQueryFilter,
  VMQueryFilter,
  K8sClusterQueryFilter,
  K8sNamespaceQueryFilter,
  K8sNodeQueryFilter,
  K8sPodQueryFilter,
  K8sDeploymentQueryFilter,
  K8sStatefulSetQueryFilter,
  K8sDaemonSetQueryFilter,
  K8sServiceQueryFilter,
  K8sPVQueryFilter,
  K8sPVCQueryFilter,
  InfrastructureQueryOptions,
} from '../infrastructure-queries.types';

describe('AgentQueryFilter interface', () => {
  it('should allow empty filter (all fields optional)', () => {
    const filter: AgentQueryFilter = {};
    expect(filter.name).toBeUndefined();
    expect(filter.status).toBeUndefined();
  });

  it('should accept status, types, and labels', () => {
    const filter: AgentQueryFilter = {
      name: 'agent-prod-01',
      type: 'host',
      types: ['host', 'k8s'],
      status: 'healthy',
      labels: { region: 'us-east-1' },
    };
    expect(filter.status).toBe('healthy');
    expect(filter.types).toContain('k8s');
  });
});

describe('VMQueryFilter interface', () => {
  it('should allow empty filter', () => {
    const filter: VMQueryFilter = {};
    expect(filter.provider).toBeUndefined();
  });

  it('should accept provider, region, and tags', () => {
    const filter: VMQueryFilter = {
      provider: 'aws',
      providers: ['aws', 'gcp'],
      region: 'us-east-1',
      zone: 'us-east-1a',
      instanceType: 't3.medium',
      tags: { env: 'production' },
    };
    expect(filter.provider).toBe('aws');
    expect(filter.region).toBe('us-east-1');
  });
});

describe('K8sClusterQueryFilter interface', () => {
  it('should allow empty filter', () => {
    const filter: K8sClusterQueryFilter = {};
    expect(filter.name).toBeUndefined();
  });

  it('should accept provider, version, and labels', () => {
    const filter: K8sClusterQueryFilter = {
      name: 'prod-cluster',
      provider: 'eks',
      status: 'active',
      version: '1.28',
      labels: { tier: 'production' },
    };
    expect(filter.provider).toBe('eks');
    expect(filter.version).toBe('1.28');
  });
});

describe('K8sNamespaceQueryFilter interface', () => {
  it('should require clusterId', () => {
    const filter: K8sNamespaceQueryFilter = { clusterId: 'cluster-abc' };
    expect(filter.clusterId).toBe('cluster-abc');
    expect(filter.isSystem).toBeUndefined();
  });

  it('should accept isSystem flag', () => {
    const filter: K8sNamespaceQueryFilter = { clusterId: 'cluster-abc', isSystem: true };
    expect(filter.isSystem).toBe(true);
  });
});

describe('K8sNodeQueryFilter interface', () => {
  it('should require clusterId', () => {
    const filter: K8sNodeQueryFilter = { clusterId: 'cluster-abc' };
    expect(filter.clusterId).toBe('cluster-abc');
  });

  it('should accept role and readiness flags', () => {
    const filter: K8sNodeQueryFilter = {
      clusterId: 'cluster-abc',
      roles: ['control-plane'],
      isReady: true,
      isControlPlane: true,
    };
    expect(filter.roles).toContain('control-plane');
    expect(filter.isReady).toBe(true);
  });
});

describe('K8sPodQueryFilter interface', () => {
  it('should require clusterId', () => {
    const filter: K8sPodQueryFilter = { clusterId: 'cluster-abc' };
    expect(filter.clusterId).toBe('cluster-abc');
  });

  it('should accept phase, QoS class, and restart flags', () => {
    const filter: K8sPodQueryFilter = {
      clusterId: 'cluster-abc',
      namespace: 'default',
      phase: 'Running',
      qosClass: 'Burstable',
      hasRestarts: true,
      minRestarts: 3,
    };
    expect(filter.phase).toBe('Running');
    expect(filter.minRestarts).toBe(3);
  });
});

describe('K8sServiceQueryFilter interface', () => {
  it('should require clusterId', () => {
    const filter: K8sServiceQueryFilter = { clusterId: 'cluster-abc' };
    expect(filter.clusterId).toBe('cluster-abc');
  });

  it('should accept service type', () => {
    const filter: K8sServiceQueryFilter = {
      clusterId: 'cluster-abc',
      type: 'LoadBalancer',
      namespace: 'default',
    };
    expect(['ClusterIP', 'NodePort', 'LoadBalancer', 'ExternalName']).toContain(filter.type);
  });
});

describe('K8sPVQueryFilter interface', () => {
  it('should require clusterId', () => {
    const filter: K8sPVQueryFilter = { clusterId: 'cluster-abc' };
    expect(filter.clusterId).toBe('cluster-abc');
  });

  it('should accept status and reclaim policy', () => {
    const filter: K8sPVQueryFilter = {
      clusterId: 'cluster-abc',
      status: 'Bound',
      reclaimPolicy: 'Retain',
      storageClass: 'standard',
    };
    expect(filter.status).toBe('Bound');
    expect(filter.reclaimPolicy).toBe('Retain');
  });
});

describe('K8sPVCQueryFilter interface', () => {
  it('should accept status from the union', () => {
    const filter: K8sPVCQueryFilter = {
      clusterId: 'cluster-abc',
      status: 'Bound',
    };
    expect(['Pending', 'Bound', 'Lost']).toContain(filter.status);
  });
});

describe('InfrastructureQueryOptions interface', () => {
  it('should allow empty options (all optional)', () => {
    const opts: InfrastructureQueryOptions = {};
    expect(opts.includeDeleted).toBeUndefined();
    expect(opts.includeMetrics).toBeUndefined();
    expect(opts.expandRelations).toBeUndefined();
  });

  it('should accept boolean flags', () => {
    const opts: InfrastructureQueryOptions = {
      includeDeleted: false,
      includeMetrics: true,
      expandRelations: true,
    };
    expect(opts.includeMetrics).toBe(true);
  });
});
