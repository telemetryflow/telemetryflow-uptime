import { TopologyBuilder } from '../services/TopologyBuilder';
import { SnapshotResource } from '../model/TopologyTypes';

const CLUSTER = 'cluster-a';

function build(resources: SnapshotResource[], viewMode: 'resources' | 'traffic' = 'resources') {
  return new TopologyBuilder(resources, {
    clusterId: CLUSTER,
    viewMode,
    showPolicyEffect: false,
  }).build();
}

describe('TopologyBuilder', () => {
  it('emits a manages edge for ownerReferences', () => {
    const resources: SnapshotResource[] = [
      { kind: 'Deployment', metadata: { name: 'web', namespace: 'default', labels: { app: 'web' } }, spec: { replicas: 1 }, status: { replicas: 1, readyReplicas: 1 } },
      {
        kind: 'ReplicaSet',
        metadata: {
          name: 'web-abc',
          namespace: 'default',
          ownerReferences: [{ kind: 'Deployment', name: 'web' }],
        },
      },
    ];
    const t = build(resources);
    const managesEdge = t.edges.find((e) => e.type === 'manages');
    expect(managesEdge).toBeDefined();
    expect(managesEdge!.source).toBe(`${CLUSTER}:default:Deployment:web`);
    expect(managesEdge!.target).toBe(`${CLUSTER}:default:ReplicaSet:web-abc`);
  });

  it('emits an exposes edge from Service selector to matching Pod', () => {
    const resources: SnapshotResource[] = [
      { kind: 'Service', metadata: { name: 'web-svc', namespace: 'default' }, spec: { selector: { app: 'web' } } },
      { kind: 'Pod', metadata: { name: 'web-1', namespace: 'default', labels: { app: 'web' } }, status: { phase: 'Running', containerStatuses: [{ ready: true }] } },
      { kind: 'Pod', metadata: { name: 'other-1', namespace: 'default', labels: { app: 'other' } }, status: { phase: 'Running', containerStatuses: [{ ready: true }] } },
    ];
    const t = build(resources);
    const exposes = t.edges.filter((e) => e.type === 'exposes');
    expect(exposes).toHaveLength(1);
    expect(exposes[0].target).toBe(`${CLUSTER}:default:Pod:web-1`);
  });

  it('emits a routes-to edge from Ingress backend to Service', () => {
    const resources: SnapshotResource[] = [
      {
        kind: 'Ingress',
        metadata: { name: 'web-ing', namespace: 'default' },
        spec: { rules: [{ http: { paths: [{ backend: { service: { name: 'web-svc' } } }] } }] },
      },
      { kind: 'Service', metadata: { name: 'web-svc', namespace: 'default' }, spec: { selector: { app: 'web' } } },
    ];
    const t = build(resources);
    const routes = t.edges.find((e) => e.type === 'routes-to');
    expect(routes).toBeDefined();
    expect(routes!.source).toBe(`${CLUSTER}:default:Ingress:web-ing`);
    expect(routes!.target).toBe(`${CLUSTER}:default:Service:web-svc`);
  });

  it('emits uses edges for Pod -> ConfigMap and PVC -> PV/StorageClass', () => {
    const resources: SnapshotResource[] = [
      {
        kind: 'Pod',
        metadata: { name: 'web-1', namespace: 'default', labels: { app: 'web' } },
        spec: { volumes: [{ configMap: { name: 'web-cfg' } }, { persistentVolumeClaim: { claimName: 'web-pvc' } }] },
        status: { phase: 'Running', containerStatuses: [{ ready: true }] },
      },
      { kind: 'ConfigMap', metadata: { name: 'web-cfg', namespace: 'default' } },
      { kind: 'PersistentVolumeClaim', metadata: { name: 'web-pvc', namespace: 'default' }, spec: { volumeName: 'pv-1', storageClassName: 'fast' } },
      { kind: 'PersistentVolume', metadata: { name: 'pv-1', namespace: '' } },
      { kind: 'StorageClass', metadata: { name: 'fast', namespace: '' } },
    ];
    const t = build(resources);
    const uses = t.edges.filter((e) => e.type === 'uses');
    const targets = uses.map((e) => e.target);
    expect(targets).toContain(`${CLUSTER}:default:ConfigMap:web-cfg`);
    expect(targets).toContain(`${CLUSTER}:default:PersistentVolumeClaim:web-pvc`);
    expect(targets).toContain(`${CLUSTER}::PersistentVolume:pv-1`);
    expect(targets).toContain(`${CLUSTER}::StorageClass:fast`);
  });

  it('emits configures (HPA) and protects (NetworkPolicy) edges', () => {
    const resources: SnapshotResource[] = [
      { kind: 'Deployment', metadata: { name: 'web', namespace: 'default', labels: { app: 'web' } }, spec: { replicas: 2, template: { metadata: { labels: { app: 'web' } } } }, status: { replicas: 2, readyReplicas: 2 } },
      { kind: 'HorizontalPodAutoscaler', metadata: { name: 'web-hpa', namespace: 'default' }, spec: { scaleTargetRef: { kind: 'Deployment', name: 'web' } } },
      { kind: 'NetworkPolicy', metadata: { name: 'web-np', namespace: 'default' }, spec: { podSelector: { matchLabels: { app: 'web' } } } },
    ];
    const t = build(resources);
    expect(t.edges.find((e) => e.type === 'configures')).toBeDefined();
    expect(t.edges.find((e) => e.type === 'protects')).toBeDefined();
  });

  it('traffic view keeps only Ingress/Service/Pod nodes and exposes/routes-to edges', () => {
    const resources: SnapshotResource[] = [
      { kind: 'Deployment', metadata: { name: 'web', namespace: 'default', labels: { app: 'web' } }, spec: { replicas: 1 }, status: { replicas: 1, readyReplicas: 1 } },
      { kind: 'Service', metadata: { name: 'web-svc', namespace: 'default' }, spec: { selector: { app: 'web' } } },
      { kind: 'Pod', metadata: { name: 'web-1', namespace: 'default', labels: { app: 'web' } }, status: { phase: 'Running', containerStatuses: [{ ready: true }] } },
    ];
    const t = build(resources, 'traffic');
    expect(t.nodes.some((n) => n.kind === 'Deployment')).toBe(false);
    expect(t.edges.every((e) => e.type === 'exposes' || e.type === 'routes-to')).toBe(true);
  });
});
