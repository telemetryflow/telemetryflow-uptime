import {
  SignalType,
  InfrastructureType,
  DataSourceType,
  getDataSource,
} from '../SignalType';

describe('SignalType enum', () => {
  it('should have correct string values', () => {
    expect(SignalType.METRICS).toBe('metrics');
    expect(SignalType.LOGS).toBe('logs');
    expect(SignalType.TRACES).toBe('traces');
    expect(SignalType.EXEMPLARS).toBe('exemplars');
    expect(SignalType.CORRELATIONS).toBe('correlations');
  });
});

describe('InfrastructureType enum', () => {
  it('should have correct agent and vm values', () => {
    expect(InfrastructureType.AGENT).toBe('agent');
    expect(InfrastructureType.VM).toBe('vm');
  });

  it('should have correct K8s resource values', () => {
    expect(InfrastructureType.K8S_CLUSTER).toBe('k8s_cluster');
    expect(InfrastructureType.K8S_NAMESPACE).toBe('k8s_namespace');
    expect(InfrastructureType.K8S_NODE).toBe('k8s_node');
    expect(InfrastructureType.K8S_POD).toBe('k8s_pod');
    expect(InfrastructureType.K8S_DEPLOYMENT).toBe('k8s_deployment');
    expect(InfrastructureType.K8S_STATEFULSET).toBe('k8s_statefulset');
    expect(InfrastructureType.K8S_DAEMONSET).toBe('k8s_daemonset');
    expect(InfrastructureType.K8S_SERVICE).toBe('k8s_service');
    expect(InfrastructureType.K8S_PV).toBe('k8s_pv');
    expect(InfrastructureType.K8S_PVC).toBe('k8s_pvc');
  });

  it('should have correct monitoring values', () => {
    expect(InfrastructureType.UPTIME_MONITOR).toBe('uptime_monitor');
    expect(InfrastructureType.STATUS_PAGE).toBe('status_page');
    expect(InfrastructureType.STATUS_PAGE_INCIDENT).toBe('status_page_incident');
    expect(InfrastructureType.SERVICE_MAP_SERVICE).toBe('service_map_service');
    expect(InfrastructureType.SERVICE_MAP_DEPENDENCY).toBe('service_map_dependency');
    expect(InfrastructureType.NETWORK_MAP_NODE).toBe('network_map_node');
    expect(InfrastructureType.NETWORK_MAP_CONNECTION).toBe('network_map_connection');
  });
});

describe('DataSourceType enum', () => {
  it('should have correct values', () => {
    expect(DataSourceType.CLICKHOUSE).toBe('clickhouse');
    expect(DataSourceType.POSTGRES).toBe('postgres');
    expect(DataSourceType.FEDERATED).toBe('federated');
  });
});

describe('getDataSource', () => {
  it('should route all signal types to CLICKHOUSE', () => {
    expect(getDataSource(SignalType.METRICS)).toBe(DataSourceType.CLICKHOUSE);
    expect(getDataSource(SignalType.LOGS)).toBe(DataSourceType.CLICKHOUSE);
    expect(getDataSource(SignalType.TRACES)).toBe(DataSourceType.CLICKHOUSE);
    expect(getDataSource(SignalType.EXEMPLARS)).toBe(DataSourceType.CLICKHOUSE);
    expect(getDataSource(SignalType.CORRELATIONS)).toBe(DataSourceType.CLICKHOUSE);
  });

  it('should route AGENT and VM to POSTGRES', () => {
    expect(getDataSource(InfrastructureType.AGENT)).toBe(DataSourceType.POSTGRES);
    expect(getDataSource(InfrastructureType.VM)).toBe(DataSourceType.POSTGRES);
  });

  it('should route all K8s resource types to POSTGRES', () => {
    expect(getDataSource(InfrastructureType.K8S_CLUSTER)).toBe(DataSourceType.POSTGRES);
    expect(getDataSource(InfrastructureType.K8S_NAMESPACE)).toBe(DataSourceType.POSTGRES);
    expect(getDataSource(InfrastructureType.K8S_NODE)).toBe(DataSourceType.POSTGRES);
    expect(getDataSource(InfrastructureType.K8S_POD)).toBe(DataSourceType.POSTGRES);
    expect(getDataSource(InfrastructureType.K8S_DEPLOYMENT)).toBe(DataSourceType.POSTGRES);
    expect(getDataSource(InfrastructureType.K8S_STATEFULSET)).toBe(DataSourceType.POSTGRES);
    expect(getDataSource(InfrastructureType.K8S_DAEMONSET)).toBe(DataSourceType.POSTGRES);
    expect(getDataSource(InfrastructureType.K8S_SERVICE)).toBe(DataSourceType.POSTGRES);
    expect(getDataSource(InfrastructureType.K8S_PV)).toBe(DataSourceType.POSTGRES);
    expect(getDataSource(InfrastructureType.K8S_PVC)).toBe(DataSourceType.POSTGRES);
  });

  it('should route all monitoring types to POSTGRES', () => {
    expect(getDataSource(InfrastructureType.UPTIME_MONITOR)).toBe(DataSourceType.POSTGRES);
    expect(getDataSource(InfrastructureType.STATUS_PAGE)).toBe(DataSourceType.POSTGRES);
    expect(getDataSource(InfrastructureType.STATUS_PAGE_INCIDENT)).toBe(DataSourceType.POSTGRES);
    expect(getDataSource(InfrastructureType.SERVICE_MAP_SERVICE)).toBe(DataSourceType.POSTGRES);
    expect(getDataSource(InfrastructureType.SERVICE_MAP_DEPENDENCY)).toBe(DataSourceType.POSTGRES);
    expect(getDataSource(InfrastructureType.NETWORK_MAP_NODE)).toBe(DataSourceType.POSTGRES);
    expect(getDataSource(InfrastructureType.NETWORK_MAP_CONNECTION)).toBe(DataSourceType.POSTGRES);
  });

  it('should return FEDERATED for an unknown type via default branch', () => {
    // Casting unknown value to test the default branch
    expect(getDataSource('unknown_type' as any)).toBe(DataSourceType.FEDERATED);
  });
});
