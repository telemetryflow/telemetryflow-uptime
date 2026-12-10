import 'reflect-metadata';
import { GetNetworkTopologyHandler } from '../application/handlers/GetNetworkTopology.handler';
import { GetNetworkTopologyQuery } from '../application/queries';

const ORG_ID = 'org-00000000-0000-0000-0000-000000000001';

function makeQueryBuilder(rows: any[] = []) {
  const qb: any = {
    select: jest.fn().mockReturnThis(),
    from: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    innerJoin: jest.fn().mockReturnThis(),
    getRawMany: jest.fn().mockResolvedValue(rows),
  };
  return qb;
}

function makeDataSource(overrides: {
  vms?: any[];
  k8sNodes?: any[];
  agents?: any[];
  pods?: any[];
  services?: any[];
  ingresses?: any[];
} = {}) {
  const vms = overrides.vms ?? [];
  const k8sNodes = overrides.k8sNodes ?? [];
  const agents = overrides.agents ?? [];
  const pods = overrides.pods ?? [];
  const services = overrides.services ?? [];
  const ingresses = overrides.ingresses ?? [];

  let callIndex = 0;
  const sequences = [vms, k8sNodes, agents, pods, services, ingresses];

  return {
    createQueryBuilder: jest.fn().mockImplementation(() => {
      const rows = sequences[callIndex % sequences.length] ?? [];
      callIndex++;
      return makeQueryBuilder(rows);
    }),
  } as any;
}

/**
 * Minimal ClickHouseService stub. By default returns no traffic snapshots, so
 * topology enrichment is a no-op and node metrics stay at their base values.
 */
function makeClickhouse(trafficRows: any[] = []) {
  return {
    getDatabase: jest.fn().mockReturnValue('telemetryflow_db'),
    getClient: jest.fn().mockReturnValue({
      query: jest.fn().mockResolvedValue({
        json: jest.fn().mockResolvedValue(trafficRows),
      }),
    }),
  } as any;
}

describe('GetNetworkTopologyHandler — execute', () => {
  it('returns empty topology when no resources found', async () => {
    const dataSource = makeDataSource();
    const handler = new GetNetworkTopologyHandler(dataSource, makeClickhouse());
    const query = new GetNetworkTopologyQuery(ORG_ID);

    const result = await handler.execute(query);

    expect(result.nodes).toEqual([]);
    expect(result.connections).toEqual([]);
    expect(result.clusters).toEqual([]);
    expect(result.summary.totalNodes).toBe(0);
    expect(result.summary.totalConnections).toBe(0);
    expect(result.generatedAt).toBeGreaterThan(0);
  });

  it('maps VM rows to server nodes', async () => {
    const vmRows = [
      {
        id: 'vm-001',
        name: 'web-server-1',
        display_name: 'Web Server 1',
        hostname: 'web-01.internal',
        ip_addresses: ['10.0.0.1'],
        provider: 'aws',
        region: 'ap-southeast-1',
        zone: 'ap-southeast-1a',
        status: 'running',
        instance_type: 't3.medium',
        os_type: 'linux',
        cpu_cores: 2,
        memory_gb: 4,
        tags: {},
        agent_id: null,
        last_seen: null,
        created_at: new Date(),
        updated_at: new Date(),
      },
    ];

    const dataSource = makeDataSource({ vms: vmRows });
    const handler = new GetNetworkTopologyHandler(dataSource, makeClickhouse());
    const result = await handler.execute(new GetNetworkTopologyQuery(ORG_ID));

    expect(result.nodes).toHaveLength(1);
    expect(result.nodes[0].id).toBe('vm-vm-001');
    expect(result.nodes[0].name).toBe('Web Server 1');
    expect(result.nodes[0].type).toBe('server');
    expect(result.nodes[0].status).toBe('healthy');
    expect(result.nodes[0].ipAddress).toBe('10.0.0.1');
  });

  it('enriches VM node metrics from network_map_traffic snapshots', async () => {
    const vmRows = [
      {
        id: 'vm-001', name: 'web', display_name: 'Web', hostname: 'web-01',
        ip_addresses: ['10.0.0.1'], provider: 'aws', region: 'r', zone: 'z',
        status: 'running', instance_type: 't', os_type: 'linux', cpu_cores: 2,
        memory_gb: 4, tags: {}, agent_id: null, last_seen: null,
        created_at: null, updated_at: null,
      },
    ];
    const trafficRows = [
      {
        node_id: 'vm-001', cpu_usage: 42.5, memory_usage: 63.1,
        network_in: 1_000_000, network_out: 2_000_000, active_connections: 128,
      },
    ];
    const dataSource = makeDataSource({ vms: vmRows });
    const handler = new GetNetworkTopologyHandler(dataSource, makeClickhouse(trafficRows));
    const result = await handler.execute(new GetNetworkTopologyQuery(ORG_ID));

    const node = result.nodes[0];
    expect(node.metrics.cpuUsage).toBe(42.5);
    expect(node.metrics.memoryUsage).toBe(63.1);
    expect(node.metrics.networkIn).toBe(1_000_000);
    expect(node.metrics.networkOut).toBe(2_000_000);
    expect(node.metrics.connections).toBe(128);
  });

  it('leaves node metrics at zero when ClickHouse enrichment fails', async () => {
    const vmRows = [
      {
        id: 'vm-err', name: 'vm', display_name: 'VM', hostname: 'vm',
        ip_addresses: [], provider: 'gcp', region: 'r', zone: 'z',
        status: 'running', instance_type: 't', os_type: 'linux', cpu_cores: 1,
        memory_gb: 1, tags: {}, agent_id: null, last_seen: null,
        created_at: null, updated_at: null,
      },
    ];
    const dataSource = makeDataSource({ vms: vmRows });
    const brokenCh = {
      getDatabase: jest.fn().mockReturnValue('telemetryflow_db'),
      getClient: jest.fn().mockReturnValue({
        query: jest.fn().mockRejectedValue(new Error('CH down')),
      }),
    } as any;
    const handler = new GetNetworkTopologyHandler(dataSource, brokenCh);
    const result = await handler.execute(new GetNetworkTopologyQuery(ORG_ID));

    expect(result.nodes[0].metrics.cpuUsage).toBe(0);
    expect(result.nodes[0].metrics.networkIn).toBe(0);
  });

  it('maps running VM to healthy status', async () => {
    const vmRows = [{ id: 'vm-run', name: 'vm', display_name: 'VM', hostname: 'vm', ip_addresses: [], provider: 'gcp', region: 'r', zone: 'z', status: 'running', instance_type: 't', os_type: 'linux', cpu_cores: 1, memory_gb: 1, tags: {}, agent_id: null, last_seen: null, created_at: null, updated_at: null }];
    const dataSource = makeDataSource({ vms: vmRows });
    const handler = new GetNetworkTopologyHandler(dataSource, makeClickhouse());
    const result = await handler.execute(new GetNetworkTopologyQuery(ORG_ID));

    expect(result.nodes[0].status).toBe('healthy');
  });

  it('maps stopped VM to down status', async () => {
    const vmRows = [{ id: 'vm-stop', name: 'vm', display_name: 'VM', hostname: 'vm', ip_addresses: [], provider: 'gcp', region: 'r', zone: 'z', status: 'stopped', instance_type: 't', os_type: 'linux', cpu_cores: 1, memory_gb: 1, tags: {}, agent_id: null, last_seen: null, created_at: null, updated_at: null }];
    const dataSource = makeDataSource({ vms: vmRows });
    const handler = new GetNetworkTopologyHandler(dataSource, makeClickhouse());
    const result = await handler.execute(new GetNetworkTopologyQuery(ORG_ID));

    expect(result.nodes[0].status).toBe('down');
  });

  it('maps k8s node with Ready status to healthy', async () => {
    const k8sRows = [
      {
        id: 'kn-001',
        name: 'k8s-node-1',
        status: 'Ready',
        cluster_id: 'cluster-1',
        cluster_name: 'prod',
        region: 'ap-southeast-1',
        provider: 'eks',
        kubernetes_version: '1.28',
        cpu_capacity: '4',
        memory_capacity: '8Gi',
        labels: {},
        created_at: new Date(),
        updated_at: new Date(),
      },
    ];

    const dataSource = makeDataSource({ k8sNodes: k8sRows });
    const handler = new GetNetworkTopologyHandler(dataSource, makeClickhouse());
    const result = await handler.execute(new GetNetworkTopologyQuery(ORG_ID));

    const k8sNode = result.nodes.find((n: any) => n.id === 'k8s-kn-001');
    expect(k8sNode).toBeDefined();
    expect(k8sNode!.status).toBe('healthy');
    expect(k8sNode!.type).toBe('server');
  });

  it('includes k8s cluster summary in clusters array', async () => {
    const k8sRows = [
      { id: 'kn-1', name: 'node-1', status: 'Ready', cluster_id: 'cluster-1', cluster_name: 'prod', region: 'us-east-1', provider: 'eks', kubernetes_version: '1.28', cpu_capacity: '4', memory_capacity: '8Gi', labels: {}, created_at: null, updated_at: null },
      { id: 'kn-2', name: 'node-2', status: 'Ready', cluster_id: 'cluster-1', cluster_name: 'prod', region: 'us-east-1', provider: 'eks', kubernetes_version: '1.28', cpu_capacity: '4', memory_capacity: '8Gi', labels: {}, created_at: null, updated_at: null },
    ];

    const dataSource = makeDataSource({ k8sNodes: k8sRows });
    const handler = new GetNetworkTopologyHandler(dataSource, makeClickhouse());
    const result = await handler.execute(new GetNetworkTopologyQuery(ORG_ID));

    expect(result.clusters).toHaveLength(1);
    expect(result.clusters[0].id).toBe('cluster-1');
    expect(result.clusters[0].name).toBe('prod');
    expect(result.clusters[0].nodeIds).toHaveLength(2);
  });

  it('creates hub-and-spoke connections between k8s nodes in same cluster', async () => {
    const k8sRows = [
      { id: 'kn-1', name: 'node-1', status: 'Ready', cluster_id: 'cluster-1', cluster_name: 'prod', region: 'us-east-1', provider: 'eks', kubernetes_version: '1.28', cpu_capacity: '4', memory_capacity: '8Gi', labels: {}, created_at: null, updated_at: null },
      { id: 'kn-2', name: 'node-2', status: 'Ready', cluster_id: 'cluster-1', cluster_name: 'prod', region: 'us-east-1', provider: 'eks', kubernetes_version: '1.28', cpu_capacity: '4', memory_capacity: '8Gi', labels: {}, created_at: null, updated_at: null },
    ];

    const dataSource = makeDataSource({ k8sNodes: k8sRows });
    const handler = new GetNetworkTopologyHandler(dataSource, makeClickhouse());
    const result = await handler.execute(new GetNetworkTopologyQuery(ORG_ID));

    const k8sConnections = result.connections.filter((c: any) =>
      c.metadata?.type === 'k8s-cluster-internal',
    );
    expect(k8sConnections).toHaveLength(1);
    expect(k8sConnections[0].port).toBe(6443);
  });

  it('summary counts match node statuses', async () => {
    const vmRows = [
      { id: 'vm-1', name: 'vm1', display_name: 'VM1', hostname: 'vm1', ip_addresses: [], provider: 'aws', region: 'us', zone: 'z', status: 'running', instance_type: 't', os_type: 'linux', cpu_cores: 1, memory_gb: 1, tags: {}, agent_id: null, last_seen: null, created_at: null, updated_at: null },
      { id: 'vm-2', name: 'vm2', display_name: 'VM2', hostname: 'vm2', ip_addresses: [], provider: 'aws', region: 'us', zone: 'z', status: 'stopped', instance_type: 't', os_type: 'linux', cpu_cores: 1, memory_gb: 1, tags: {}, agent_id: null, last_seen: null, created_at: null, updated_at: null },
    ];

    const dataSource = makeDataSource({ vms: vmRows });
    const handler = new GetNetworkTopologyHandler(dataSource, makeClickhouse());
    const result = await handler.execute(new GetNetworkTopologyQuery(ORG_ID));

    expect(result.summary.totalNodes).toBe(2);
    expect(result.summary.healthyNodes).toBe(1);
    expect(result.summary.downNodes).toBe(1);
  });

  it('filters by cluster name when cluster param provided', async () => {
    const k8sRows = [
      { id: 'kn-1', name: 'node-1', status: 'Ready', cluster_id: 'cluster-1', cluster_name: 'prod', region: 'us-east-1', provider: 'eks', kubernetes_version: '1.28', cpu_capacity: '4', memory_capacity: '8Gi', labels: {}, created_at: null, updated_at: null },
    ];

    let capturedQuery: any;
    const dataSource = {
      createQueryBuilder: jest.fn().mockImplementation(() => {
        const qb: any = {
          select: jest.fn().mockReturnThis(),
          from: jest.fn().mockReturnThis(),
          where: jest.fn().mockReturnThis(),
          andWhere: jest.fn().mockImplementation((condition: string, params: any) => {
            if (condition.includes('cluster')) capturedQuery = params;
            return qb;
          }),
          innerJoin: jest.fn().mockReturnThis(),
          getRawMany: jest.fn().mockResolvedValue(k8sRows),
        };
        return qb;
      }),
    } as any;

    const handler = new GetNetworkTopologyHandler(dataSource, makeClickhouse());
    await handler.execute(new GetNetworkTopologyQuery(ORG_ID, undefined, 'prod'));

    // Verify the cluster filter was applied with the right name
    expect(capturedQuery).toMatchObject({ cluster: 'prod' });
  });

  it('deduplicates agents that share hostname with VMs', async () => {
    const vmRows = [{ id: 'vm-a', name: 'server-1', display_name: 'Server 1', hostname: 'server-1', ip_addresses: [], provider: 'aws', region: 'us', zone: 'z', status: 'running', instance_type: 't', os_type: 'linux', cpu_cores: 1, memory_gb: 1, tags: {}, agent_id: 'agent-1', last_seen: null, created_at: null, updated_at: null }];
    const agentRows = [{ id: 'agent-1', name: 'agent-on-server', type: 'node', host: 'server-1', status: 'active', version: '1.0', last_heartbeat: null, created_at: null, updated_at: null }];

    const dataSource = makeDataSource({ vms: vmRows, agents: agentRows });
    const handler = new GetNetworkTopologyHandler(dataSource, makeClickhouse());
    const result = await handler.execute(new GetNetworkTopologyQuery(ORG_ID));

    // Agent sharing hostname with VM should be excluded from nodes
    const agentNodes = result.nodes.filter((n: any) => n.id.startsWith('agent-'));
    expect(agentNodes).toHaveLength(0);
  });

  it('includes generatedAt timestamp in milliseconds', async () => {
    const before = Date.now();
    const dataSource = makeDataSource();
    const handler = new GetNetworkTopologyHandler(dataSource, makeClickhouse());
    const result = await handler.execute(new GetNetworkTopologyQuery(ORG_ID));
    const after = Date.now();

    expect(result.generatedAt).toBeGreaterThanOrEqual(before);
    expect(result.generatedAt).toBeLessThanOrEqual(after + 10);
  });
});
