import 'reflect-metadata';
import { AuroraCluster } from '../db-aws-rds-aurora/domain/aggregates/aurora-cluster.aggregate';
import { AuroraInstance } from '../db-aws-rds-aurora/domain/entities/aurora-instance.entity';
import { GlobalDatabase } from '../db-aws-rds-aurora/domain/entities/global-database.entity';
import { AuroraFailoverDetectedEvent } from '../db-aws-rds-aurora/domain/events/aurora-failover-detected.event';
import { AuroraGlobalFailoverEvent } from '../db-aws-rds-aurora/domain/events/aurora-global-failover.event';
import { AuroraInstanceAddedEvent } from '../db-aws-rds-aurora/domain/events/aurora-instance-added.event';
import { AuroraInstanceRemovedEvent } from '../db-aws-rds-aurora/domain/events/aurora-instance-removed.event';
import { AuroraScalingEvent } from '../db-aws-rds-aurora/domain/events/aurora-scaling-event.event';
import { ACUCapacity } from '../db-aws-rds-aurora/domain/value-objects/acu-capacity.vo';
import { ClusterEndpoint } from '../db-aws-rds-aurora/domain/value-objects/cluster-endpoint.vo';
import { InstanceRole, InstanceRoleEnum } from '../db-aws-rds-aurora/domain/value-objects/instance-role.vo';
import { ReplicationLag } from '../db-aws-rds-aurora/domain/value-objects/replication-lag.vo';
import { AuroraClusterResponseDto, AuroraInstanceResponseDto } from '../db-aws-rds-aurora/application/dto/aurora-cluster-response.dto';
import { AuroraGlobalResponseDto, GlobalSecondaryClusterDto, AuroraFeaturesResponseDto, AuroraEventsQueryDto } from '../db-aws-rds-aurora/application/dto/aurora-global-response.dto';
import { AuroraMetricsQueryDto } from '../db-aws-rds-aurora/application/dto/aurora-metrics-query.dto';
import { AuroraTopSQLDto, AuroraWaitEventDto, AuroraPerformanceInsightsResponseDto } from '../db-aws-rds-aurora/application/dto/aurora-pi-response.dto';
import { AuroraMetricPointDto, IngestAuroraMetricsDto } from '../db-aws-rds-aurora/application/dto/ingest-aurora-metrics.dto';
import { RegisterAuroraClusterDto } from '../db-aws-rds-aurora/application/dto/register-aurora-cluster.dto';
import { UpdateAuroraClusterDto } from '../db-aws-rds-aurora/application/dto/update-aurora-cluster.dto';
import { AuroraFailoverDetectedHandler } from '../db-aws-rds-aurora/application/event-handlers/aurora-failover-detected.handler';
import { AuroraGlobalFailoverHandler } from '../db-aws-rds-aurora/application/event-handlers/aurora-global-failover.handler';
import { AuroraScalingEventHandler } from '../db-aws-rds-aurora/application/event-handlers/aurora-scaling-event.handler';

const ORG_ID = 'a0000000-0000-0000-0000-000000000001';

describe('AuroraCluster Aggregate', () => {
  const baseProps = {
    organizationId: ORG_ID,
    dbConnectionId: 'conn-1',
    clusterArn: 'arn:aws:rds:us-east-1:123:cluster/test',
    clusterIdentifier: 'test-cluster',
    engineType: 'aurora-mysql',
  };

  it('register creates a cluster with defaults', () => {
    const cluster = AuroraCluster.register(baseProps);
    expect(cluster.id).toBeDefined();
    expect(cluster.organizationId).toBe(ORG_ID);
    expect(cluster.clusterIdentifier).toBe('test-cluster');
    expect(cluster.clusterStatus).toBe('available');
    expect(cluster.readerInstanceIds).toEqual([]);
    expect(cluster.customEndpoints).toEqual([]);
    expect(cluster.availabilityZones).toEqual([]);
    expect(cluster.isServerlessV2).toBe(false);
    expect(cluster.isGlobalDatabase).toBe(false);
    expect(cluster.parallelQueryEnabled).toBe(false);
    expect(cluster.deletionProtection).toBe(true);
    expect(cluster.createdAt).toBeInstanceOf(Date);
  });

  it('register with all optional props', () => {
    const cluster = AuroraCluster.register({
      ...baseProps,
      workspaceId: 'ws-1',
      engineVersion: '8.0',
      clusterStatus: 'creating',
      writerInstanceId: 'writer-1',
      readerInstanceIds: ['reader-1', 'reader-2'],
      clusterEndpoint: 'cluster.example.com',
      readerEndpoint: 'reader.example.com',
      customEndpoints: [{ endpoint: 'custom.example.com', targetInstances: ['reader-1'] }],
      availabilityZones: ['us-east-1a', 'us-east-1b'],
      isServerlessV2: true,
      minAcu: 0.5,
      maxAcu: 128,
      isGlobalDatabase: true,
      globalClusterArn: 'arn:aws:rds::global:cluster/gc',
      backtrackWindow: 86400,
      parallelQueryEnabled: true,
      deletionProtection: false,
    });
    expect(cluster.workspaceId).toBe('ws-1');
    expect(cluster.engineVersion).toBe('8.0');
    expect(cluster.clusterStatus).toBe('creating');
    expect(cluster.writerInstanceId).toBe('writer-1');
    expect(cluster.readerInstanceIds).toEqual(['reader-1', 'reader-2']);
    expect(cluster.minAcu).toBe(0.5);
    expect(cluster.maxAcu).toBe(128);
    expect(cluster.isGlobalDatabase).toBe(true);
    expect(cluster.backtrackWindow).toBe(86400);
    expect(cluster.deletionProtection).toBe(false);
  });

  it('updateTopology detects added instances', () => {
    const cluster = AuroraCluster.register(baseProps);
    cluster.clearDomainEvents();
    cluster.updateTopology({ readerInstanceIds: ['reader-new'] });
    const events = cluster.getDomainEvents();
    expect(events).toHaveLength(1);
    expect(events[0]).toBeInstanceOf(AuroraInstanceAddedEvent);
    expect(events[0].instanceIdentifier).toBe('reader-new');
    expect(events[0].role).toBe('reader');
    expect(cluster.lastTopologySyncAt).toBeInstanceOf(Date);
  });

  it('updateTopology detects removed instances', () => {
    const cluster = AuroraCluster.register({ ...baseProps, readerInstanceIds: ['r1', 'r2'] });
    cluster.clearDomainEvents();
    cluster.updateTopology({ readerInstanceIds: ['r1'] });
    const events = cluster.getDomainEvents();
    expect(events).toHaveLength(1);
    expect(events[0]).toBeInstanceOf(AuroraInstanceRemovedEvent);
    expect(events[0].instanceIdentifier).toBe('r2');
  });

  it('updateTopology detects writer addition', () => {
    const cluster = AuroraCluster.register(baseProps);
    cluster.clearDomainEvents();
    cluster.updateTopology({ writerInstanceId: 'new-writer' });
    const events = cluster.getDomainEvents();
    expect(events.some(e => e instanceof AuroraInstanceAddedEvent && e.role === 'writer')).toBe(true);
  });

  it('updateTopology updates fields', () => {
    const cluster = AuroraCluster.register(baseProps);
    cluster.updateTopology({
      clusterStatus: 'modifying',
      clusterEndpoint: 'new-endpoint',
      engineVersion: '8.0.32',
    });
    expect(cluster.clusterStatus).toBe('modifying');
    expect(cluster.clusterEndpoint).toBe('new-endpoint');
    expect(cluster.engineVersion).toBe('8.0.32');
  });

  it('deregister sets deleted status', () => {
    const cluster = AuroraCluster.register(baseProps);
    cluster.deregister();
    expect(cluster.clusterStatus).toBe('deleted');
    expect(cluster.deletedAt).toBeInstanceOf(Date);
  });

  it('detectFailover returns null if no previous writer', () => {
    const cluster = AuroraCluster.register(baseProps);
    expect(cluster.detectFailover('new-writer')).toBeNull();
  });

  it('detectFailover returns null if same writer', () => {
    const cluster = AuroraCluster.register({ ...baseProps, writerInstanceId: 'w1' });
    expect(cluster.detectFailover('w1')).toBeNull();
  });

  it('detectFailover swaps writer and reader', () => {
    const cluster = AuroraCluster.register({
      ...baseProps,
      writerInstanceId: 'old-writer',
      readerInstanceIds: ['reader-1', 'new-writer'],
    });
    cluster.clearDomainEvents();
    const result = cluster.detectFailover('new-writer');
    expect(result).toEqual({ previousWriter: 'old-writer', newWriter: 'new-writer' });
    expect(cluster.writerInstanceId).toBe('new-writer');
    expect(cluster.readerInstanceIds).toContain('old-writer');
    expect(cluster.readerInstanceIds).not.toContain('new-writer');
    const events = cluster.getDomainEvents();
    expect(events).toHaveLength(1);
    expect(events[0]).toBeInstanceOf(AuroraFailoverDetectedEvent);
  });

  it('updateGlobalStatus updates fields', () => {
    const cluster = AuroraCluster.register(baseProps);
    cluster.updateGlobalStatus({ isGlobalDatabase: true, globalClusterArn: 'arn:global' });
    expect(cluster.isGlobalDatabase).toBe(true);
    expect(cluster.globalClusterArn).toBe('arn:global');
  });

  it('clearDomainEvents clears events', () => {
    const cluster = AuroraCluster.register(baseProps);
    expect(cluster.getDomainEvents()).toHaveLength(0);
    cluster.updateTopology({ readerInstanceIds: ['r1'] });
    expect(cluster.getDomainEvents().length).toBeGreaterThan(0);
    cluster.clearDomainEvents();
    expect(cluster.getDomainEvents()).toHaveLength(0);
  });
});

describe('AuroraInstance Entity', () => {
  it('create with defaults', () => {
    const instance = AuroraInstance.create({
      id: 'inst-1',
      organizationId: ORG_ID,
      clusterTopologyId: 'cluster-1',
      instanceIdentifier: 'test-instance',
      role: 'writer',
    });
    expect(instance.id).toBe('inst-1');
    expect(instance.status).toBe('available');
    expect(instance.isServerlessV2).toBe(false);
    expect(instance.promotionTier).toBe(1);
    expect(instance.autoMinorVersionUpgrade).toBe(true);
  });

  it('create with all props', () => {
    const instance = AuroraInstance.create({
      id: 'inst-2',
      organizationId: ORG_ID,
      clusterTopologyId: 'cluster-1',
      instanceIdentifier: 'reader-1',
      instanceArn: 'arn:inst',
      instanceClass: 'db.r5.large',
      role: 'reader',
      availabilityZone: 'us-east-1a',
      status: 'backing-up',
      isServerlessV2: true,
      currentAcu: 4,
      promotionTier: 2,
      performanceInsightsArn: 'arn:pi',
      engineVersion: '8.0',
      autoMinorVersionUpgrade: false,
    });
    expect(instance.instanceArn).toBe('arn:inst');
    expect(instance.instanceClass).toBe('db.r5.large');
    expect(instance.role).toBe('reader');
    expect(instance.status).toBe('backing-up');
    expect(instance.currentAcu).toBe(4);
  });

  it('updateStatus updates status and lastStatusSyncAt', () => {
    const instance = AuroraInstance.create({
      id: 'inst-1', organizationId: ORG_ID, clusterTopologyId: 'c1',
      instanceIdentifier: 'test', role: 'writer',
    });
    instance.updateStatus('modifying');
    expect(instance.status).toBe('modifying');
    expect(instance.lastStatusSyncAt).toBeInstanceOf(Date);
  });

  it('updateRole changes role', () => {
    const instance = AuroraInstance.create({
      id: 'inst-1', organizationId: ORG_ID, clusterTopologyId: 'c1',
      instanceIdentifier: 'test', role: 'writer',
    });
    instance.updateRole('reader');
    expect(instance.role).toBe('reader');
  });

  it('updateACU changes current ACU', () => {
    const instance = AuroraInstance.create({
      id: 'inst-1', organizationId: ORG_ID, clusterTopologyId: 'c1',
      instanceIdentifier: 'test', role: 'writer',
    });
    instance.updateACU(8);
    expect(instance.currentAcu).toBe(8);
  });
});

describe('GlobalDatabase Entity', () => {
  it('create with defaults', () => {
    const db = GlobalDatabase.create({
      id: 'gd-1',
      organizationId: ORG_ID,
      globalClusterArn: 'arn:global',
      globalClusterIdentifier: 'global-test',
    });
    expect(db.secondaryClusters).toEqual([]);
    expect(db.secondaryRegions).toEqual([]);
    expect(db.storageEncrypted).toBe(true);
  });

  it('create with secondary clusters', () => {
    const db = GlobalDatabase.create({
      id: 'gd-1',
      organizationId: ORG_ID,
      globalClusterArn: 'arn:global',
      globalClusterIdentifier: 'global-test',
      primaryClusterId: 'primary-1',
      primaryRegion: 'us-east-1',
      secondaryClusters: [{ clusterId: 'sec-1', region: 'eu-west-1', status: 'available' }],
      secondaryRegions: ['eu-west-1'],
      replicationStatus: 'active',
      storageEncrypted: false,
    });
    expect(db.primaryRegion).toBe('us-east-1');
    expect(db.secondaryClusters).toHaveLength(1);
    expect(db.storageEncrypted).toBe(false);
  });

  it('updateReplicationStatus', () => {
    const db = GlobalDatabase.create({
      id: 'gd-1', organizationId: ORG_ID,
      globalClusterArn: 'arn', globalClusterIdentifier: 'g',
    });
    db.updateReplicationStatus('lagging');
    expect(db.replicationStatus).toBe('lagging');
    expect(db.lastSyncAt).toBeInstanceOf(Date);
  });

  it('recordFailover returns null when same region', () => {
    const db = GlobalDatabase.create({
      id: 'gd-1', organizationId: ORG_ID,
      globalClusterArn: 'arn', globalClusterIdentifier: 'g',
      primaryRegion: 'us-east-1',
    });
    expect(db.recordFailover('us-east-1')).toBeNull();
  });

  it('recordFailover returns null when no primary region', () => {
    const db = GlobalDatabase.create({
      id: 'gd-1', organizationId: ORG_ID,
      globalClusterArn: 'arn', globalClusterIdentifier: 'g',
    });
    expect(db.recordFailover('us-west-2')).toBeNull();
  });

  it('recordFailover swaps primary', () => {
    const db = GlobalDatabase.create({
      id: 'gd-1', organizationId: ORG_ID,
      globalClusterArn: 'arn', globalClusterIdentifier: 'g',
      primaryClusterId: 'primary-1',
      primaryRegion: 'us-east-1',
      secondaryClusters: [{ clusterId: 'sec-1', region: 'eu-west-1', status: 'available' }],
      secondaryRegions: ['eu-west-1'],
    });
    const result = db.recordFailover('eu-west-1');
    expect(result).toEqual({ previousPrimary: 'us-east-1', newPrimary: 'eu-west-1' });
    expect(db.primaryRegion).toBe('eu-west-1');
    expect(db.primaryClusterId).toBe('sec-1');
    expect(db.replicationStatus).toBe('failover-in-progress');
    expect(db.secondaryRegions).toContain('us-east-1');
    expect(db.secondaryRegions).not.toContain('eu-west-1');
  });

  it('addSecondaryCluster adds unique cluster', () => {
    const db = GlobalDatabase.create({
      id: 'gd-1', organizationId: ORG_ID,
      globalClusterArn: 'arn', globalClusterIdentifier: 'g',
    });
    db.addSecondaryCluster({ clusterId: 'sec-1', region: 'eu-west-1', status: 'available' });
    expect(db.secondaryClusters).toHaveLength(1);
    expect(db.secondaryRegions).toContain('eu-west-1');
    db.addSecondaryCluster({ clusterId: 'sec-1', region: 'eu-west-1', status: 'available' });
    expect(db.secondaryClusters).toHaveLength(1);
  });

  it('removeSecondaryCluster removes cluster and cleans regions', () => {
    const db = GlobalDatabase.create({
      id: 'gd-1', organizationId: ORG_ID,
      globalClusterArn: 'arn', globalClusterIdentifier: 'g',
      secondaryClusters: [
        { clusterId: 'sec-1', region: 'eu-west-1', status: 'available' },
        { clusterId: 'sec-2', region: 'eu-west-1', status: 'available' },
      ],
      secondaryRegions: ['eu-west-1'],
    });
    db.removeSecondaryCluster('sec-1');
    expect(db.secondaryClusters).toHaveLength(1);
    expect(db.secondaryRegions).toContain('eu-west-1');
    db.removeSecondaryCluster('sec-2');
    expect(db.secondaryClusters).toHaveLength(0);
    expect(db.secondaryRegions).toHaveLength(0);
  });
});

describe('Aurora Events', () => {
  it('AuroraFailoverDetectedEvent', () => {
    const e = new AuroraFailoverDetectedEvent('c1', 'test-cluster', 'old-w', 'new-w', ORG_ID);
    expect(e.clusterId).toBe('c1');
    expect(e.previousWriter).toBe('old-w');
    expect(e.newWriter).toBe('new-w');
  });

  it('AuroraGlobalFailoverEvent', () => {
    const e = new AuroraGlobalFailoverEvent('arn', 'gc-1', 'us-east-1', 'eu-west-1', ORG_ID);
    expect(e.globalClusterArn).toBe('arn');
    expect(e.previousPrimaryRegion).toBe('us-east-1');
    expect(e.newPrimaryRegion).toBe('eu-west-1');
  });

  it('AuroraInstanceAddedEvent', () => {
    const e = new AuroraInstanceAddedEvent('c1', 'cluster', 'inst-1', 'reader', ORG_ID);
    expect(e.role).toBe('reader');
  });

  it('AuroraInstanceRemovedEvent', () => {
    const e = new AuroraInstanceRemovedEvent('c1', 'cluster', 'inst-1', ORG_ID);
    expect(e.instanceIdentifier).toBe('inst-1');
  });

  it('AuroraScalingEvent', () => {
    const e = new AuroraScalingEvent('c1', 'cluster', 'inst-1', 'scale-up', 4, 8, ORG_ID);
    expect(e.direction).toBe('scale-up');
    expect(e.previousAcu).toBe(4);
    expect(e.currentAcu).toBe(8);
  });
});

describe('ACUCapacity VO', () => {
  it('constructor and getters', () => {
    const acu = new ACUCapacity(2, 16, 8);
    expect(acu.min).toBe(2);
    expect(acu.max).toBe(16);
    expect(acu.current).toBe(8);
    expect(acu.utilizationPct).toBe(50);
    expect(acu.isScalingUp).toBe(true);
    expect(acu.isScalingDown).toBe(false);
    expect(acu.isAtMax).toBe(false);
    expect(acu.isAtMin).toBe(false);
    expect(acu.headroomPct).toBe(50);
  });

  it('at max', () => {
    const acu = new ACUCapacity(2, 16, 16);
    expect(acu.isAtMax).toBe(true);
    expect(acu.utilizationPct).toBe(100);
    expect(acu.headroomPct).toBe(0);
  });

  it('at min', () => {
    const acu = new ACUCapacity(2, 16, 2);
    expect(acu.isAtMin).toBe(true);
    expect(acu.isScalingDown).toBe(true);
    expect(acu.isScalingUp).toBe(false);
  });

  it('zero max returns 0 utilization', () => {
    const acu = new ACUCapacity(0, 0, 0);
    expect(acu.utilizationPct).toBe(0);
    expect(acu.headroomPct).toBe(0);
  });

  it('equals', () => {
    const a = new ACUCapacity(2, 16, 8);
    const b = new ACUCapacity(2, 16, 8);
    const c = new ACUCapacity(2, 16, 10);
    expect(a.equals(b)).toBe(true);
    expect(a.equals(c)).toBe(false);
  });

  it('withCurrent', () => {
    const acu = new ACUCapacity(2, 16, 4);
    const updated = acu.withCurrent(12);
    expect(updated.current).toBe(12);
    expect(updated.min).toBe(2);
  });

  it('fromRange defaults current to min', () => {
    const acu = ACUCapacity.fromRange(2, 16);
    expect(acu.current).toBe(2);
  });

  it('fromRange with current', () => {
    const acu = ACUCapacity.fromRange(2, 16, 8);
    expect(acu.current).toBe(8);
  });
});

describe('ClusterEndpoint VO', () => {
  it('toString', () => {
    const ep = new ClusterEndpoint('host.example.com', 3306);
    expect(ep.toString()).toBe('host.example.com:3306');
  });

  it('default port', () => {
    const ep = new ClusterEndpoint('host.example.com');
    expect(ep.port).toBe(3306);
    expect(ep.toString()).toBe('host.example.com:3306');
  });

  it('equals', () => {
    const a = new ClusterEndpoint('host', 3306);
    const b = new ClusterEndpoint('host', 3306);
    const c = new ClusterEndpoint('host', 3307);
    expect(a.equals(b)).toBe(true);
    expect(a.equals(c)).toBe(false);
  });

  it('fromString with port', () => {
    const ep = ClusterEndpoint.fromString('myhost:5432');
    expect(ep.host).toBe('myhost');
    expect(ep.port).toBe(5432);
  });

  it('fromString without port', () => {
    const ep = ClusterEndpoint.fromString('myhost');
    expect(ep.host).toBe('myhost');
    expect(ep.port).toBe(3306);
  });

  it('fromString throws on invalid port', () => {
    expect(() => ClusterEndpoint.fromString('host:0')).toThrow();
    expect(() => ClusterEndpoint.fromString('host:99999')).toThrow();
  });

  it('fromString throws on NaN port', () => {
    expect(() => ClusterEndpoint.fromString('host:abc')).toThrow();
  });

  it('fromString throws on empty host', () => {
    expect(() => ClusterEndpoint.fromString(':3306')).toThrow();
  });

  it('equals returns false for different host', () => {
    const a = new ClusterEndpoint('host-a', 3306);
    const b = new ClusterEndpoint('host-b', 3306);
    expect(a.equals(b)).toBe(false);
  });
});

describe('InstanceRole VO', () => {
  it('writer', () => {
    const role = InstanceRole.writer();
    expect(role.isWriter).toBe(true);
    expect(role.isReader).toBe(false);
    expect(role.toString()).toBe('writer');
  });

  it('reader', () => {
    const role = InstanceRole.reader();
    expect(role.isReader).toBe(true);
    expect(role.isWriter).toBe(false);
  });

  it('equals', () => {
    expect(InstanceRole.writer().equals(InstanceRole.writer())).toBe(true);
    expect(InstanceRole.writer().equals(InstanceRole.reader())).toBe(false);
  });

  it('fromString', () => {
    expect(InstanceRole.fromString('writer').isWriter).toBe(true);
    expect(InstanceRole.fromString('reader').isReader).toBe(true);
  });

  it('fromString throws on invalid', () => {
    expect(() => InstanceRole.fromString('invalid')).toThrow();
  });
});

describe('ReplicationLag VO', () => {
  it('healthy', () => {
    const lag = new ReplicationLag(50);
    expect(lag.isHealthy).toBe(true);
    expect(lag.isWarning).toBe(false);
    expect(lag.isCritical).toBe(false);
    expect(lag.severity).toBe('healthy');
    expect(lag.lagSeconds).toBe(0.05);
  });

  it('warning', () => {
    const lag = new ReplicationLag(200);
    expect(lag.isWarning).toBe(true);
    expect(lag.severity).toBe('warning');
  });

  it('critical', () => {
    const lag = new ReplicationLag(600);
    expect(lag.isCritical).toBe(true);
    expect(lag.severity).toBe('critical');
  });

  it('boundary at 100', () => {
    const lag = new ReplicationLag(100);
    expect(lag.isHealthy).toBe(false);
    expect(lag.isWarning).toBe(true);
  });

  it('boundary at 500', () => {
    const lag = new ReplicationLag(500);
    expect(lag.isWarning).toBe(false);
    expect(lag.isCritical).toBe(true);
  });

  it('equals', () => {
    expect(new ReplicationLag(50).equals(new ReplicationLag(50))).toBe(true);
    expect(new ReplicationLag(50).equals(new ReplicationLag(60))).toBe(false);
  });

  it('fromSeconds', () => {
    expect(ReplicationLag.fromSeconds(1).lagMs).toBe(1000);
  });

  it('zero', () => {
    expect(ReplicationLag.zero().lagMs).toBe(0);
  });
});

describe('Aurora DTOs', () => {
  it('AuroraClusterResponseDto can be instantiated', () => {
    const dto = new AuroraClusterResponseDto();
    dto.id = 'c1';
    dto.organizationId = ORG_ID;
    dto.clusterIdentifier = 'test';
    dto.clusterArn = 'arn';
    dto.engineType = 'aurora-mysql';
    dto.clusterStatus = 'available';
    dto.readerInstanceIds = [];
    dto.customEndpoints = [];
    dto.availabilityZones = [];
    dto.isServerlessV2 = false;
    dto.isGlobalDatabase = false;
    dto.parallelQueryEnabled = false;
    dto.instances = [];
    dto.instanceCount = 0;
    expect(dto.id).toBe('c1');
  });

  it('AuroraInstanceResponseDto can be instantiated', () => {
    const dto = new AuroraInstanceResponseDto();
    dto.id = 'i1';
    dto.role = 'writer';
    dto.status = 'available';
    dto.isServerlessV2 = false;
    dto.promotionTier = 1;
    expect(dto.id).toBe('i1');
  });

  it('AuroraGlobalResponseDto can be instantiated', () => {
    const dto = new AuroraGlobalResponseDto();
    dto.globalClusterArn = 'arn';
    dto.globalClusterIdentifier = 'g';
    dto.primaryRegion = 'us-east-1';
    dto.secondaryClusters = [];
    dto.failoverHistory = [];
    expect(dto.primaryRegion).toBe('us-east-1');
  });

  it('AuroraMetricsQueryDto can be instantiated', () => {
    const dto = new AuroraMetricsQueryDto();
    dto.metric_names = 'CPUUtilization';
    dto.interval = '1m';
    expect(dto.metric_names).toBe('CPUUtilization');
  });

  it('IngestAuroraMetricsDto can be instantiated', () => {
    const dto = new IngestAuroraMetricsDto();
    dto.organization_id = ORG_ID;
    dto.metrics = [];
    expect(dto.organization_id).toBe(ORG_ID);
  });

  it('AuroraMetricPointDto can be instantiated', () => {
    const dto = new AuroraMetricPointDto();
    dto.cluster_identifier = 'test';
    dto.metric_name = 'CPUUtilization';
    dto.value = 50;
    dto.timestamp = new Date().toISOString();
    expect(dto.value).toBe(50);
  });

  it('RegisterAuroraClusterDto can be instantiated', () => {
    const dto = new RegisterAuroraClusterDto();
    dto.organizationId = ORG_ID;
    dto.clusterIdentifier = 'test-cluster';
    dto.engineType = 'aurora-mysql';
    expect(dto.engineType).toBe('aurora-mysql');
  });

  it('UpdateAuroraClusterDto can be instantiated', () => {
    const dto = new UpdateAuroraClusterDto();
    dto.engineVersion = '8.0.32';
    dto.collectionIntervalSeconds = 60;
    expect(dto.engineVersion).toBe('8.0.32');
  });

  it('AuroraPerformanceInsightsResponseDto can be instantiated', () => {
    const dto = new AuroraPerformanceInsightsResponseDto();
    dto.topSQL = [];
    dto.waitEvents = [];
    dto.totalLoad = 100;
    dto.interval = '1m';
    dto.from = '2024-01-01';
    dto.to = '2024-01-02';
    expect(dto.totalLoad).toBe(100);
  });
});

describe('Aurora Event Handlers', () => {
  const mockChService = { insertEvents: jest.fn().mockResolvedValue(undefined) };

  beforeEach(() => { mockChService.insertEvents.mockClear(); });

  it('AuroraFailoverDetectedHandler handles event', async () => {
    const handler = new AuroraFailoverDetectedHandler(mockChService as any);
    await handler.handle(new AuroraFailoverDetectedEvent('c1', 'test-cluster', 'old', 'new', ORG_ID));
    expect(mockChService.insertEvents).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ event_type: 'failover', severity: 'critical' }),
      ]),
    );
  });

  it('AuroraGlobalFailoverHandler handles event', async () => {
    const handler = new AuroraGlobalFailoverHandler(mockChService as any);
    await handler.handle(new AuroraGlobalFailoverEvent('arn', 'g', 'us-east-1', 'eu-west-1', ORG_ID));
    expect(mockChService.insertEvents).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ event_type: 'failover', severity: 'critical' }),
      ]),
    );
  });

  it('AuroraScalingEventHandler handles scale-up', async () => {
    const handler = new AuroraScalingEventHandler(mockChService as any);
    await handler.handle(new AuroraScalingEvent('c1', 'cluster', 'inst', 'scale-up', 4, 8, ORG_ID));
    expect(mockChService.insertEvents).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ event_type: 'scaling', severity: 'warning' }),
      ]),
    );
  });

  it('AuroraScalingEventHandler handles scale-down', async () => {
    const handler = new AuroraScalingEventHandler(mockChService as any);
    await handler.handle(new AuroraScalingEvent('c1', 'cluster', 'inst', 'scale-down', 8, 4, ORG_ID));
    expect(mockChService.insertEvents).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ event_type: 'scaling', severity: 'info' }),
      ]),
    );
  });
});

describe('Aurora Barrel Exports', () => {
  it('events index exports all events', () => {
    const events = require('../domain/events/index');
    expect(events.AuroraFailoverDetectedEvent).toBeDefined();
    expect(events.AuroraGlobalFailoverEvent).toBeDefined();
    expect(events.AuroraInstanceAddedEvent).toBeDefined();
    expect(events.AuroraInstanceRemovedEvent).toBeDefined();
    expect(events.AuroraScalingEvent).toBeDefined();
  });

  it('queries index exports all queries', () => {
    const queries = require('../application/queries/index');
    expect(queries.ListAuroraClustersQuery).toBeDefined();
    expect(queries.GetAuroraClusterQuery).toBeDefined();
    expect(queries.GetAuroraFeaturesQuery).toBeDefined();
  });

  it('handlers index exports all handlers', () => {
    const handlers = require('../application/handlers/index');
    expect(handlers.RegisterAuroraClusterHandler).toBeDefined();
    expect(handlers.ListAuroraClustersHandler).toBeDefined();
  });
});
