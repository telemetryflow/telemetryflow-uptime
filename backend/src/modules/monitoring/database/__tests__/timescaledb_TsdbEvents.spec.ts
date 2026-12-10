import { TsdbCompressionBacklogAlertEvent } from '../db-timescaledb/domain/events/TsdbCompressionBacklogAlert.event';
import { TsdbInstanceRegisteredEvent } from '../db-timescaledb/domain/events/TsdbInstanceRegistered.event';
import { TsdbMaterializationLagAlertEvent } from '../db-timescaledb/domain/events/TsdbMaterializationLagAlert.event';
import { TsdbJobFailedEvent } from '../db-timescaledb/domain/events/TsdbJobFailed.event';

const SEED_ORG_ID = 'a0000000-0000-0000-0000-000000000001';

describe('TsdbCompressionBacklogAlertEvent', () => {
  it('should set all properties', () => {
    const event = new TsdbCompressionBacklogAlertEvent('inst-1', 'metrics', 50, SEED_ORG_ID);
    expect(event.instanceId).toBe('inst-1');
    expect(event.hypertableName).toBe('metrics');
    expect(event.uncompressedChunks).toBe(50);
    expect(event.organizationId).toBe(SEED_ORG_ID);
  });
});

describe('TsdbInstanceRegisteredEvent', () => {
  it('should set all properties', () => {
    const event = new TsdbInstanceRegisteredEvent('inst-1', 'prod-tsdb', SEED_ORG_ID);
    expect(event.instanceId).toBe('inst-1');
    expect(event.name).toBe('prod-tsdb');
    expect(event.organizationId).toBe(SEED_ORG_ID);
  });
});

describe('TsdbMaterializationLagAlertEvent', () => {
  it('should set all properties', () => {
    const event = new TsdbMaterializationLagAlertEvent('inst-1', 'cagg_hourly', 3600, SEED_ORG_ID);
    expect(event.instanceId).toBe('inst-1');
    expect(event.caggName).toBe('cagg_hourly');
    expect(event.lagSeconds).toBe(3600);
    expect(event.organizationId).toBe(SEED_ORG_ID);
  });
});

describe('TsdbJobFailedEvent', () => {
  it('should set all properties', () => {
    const event = new TsdbJobFailedEvent('inst-1', 42, 'my-app', SEED_ORG_ID);
    expect(event.instanceId).toBe('inst-1');
    expect(event.jobId).toBe(42);
    expect(event.applicationName).toBe('my-app');
    expect(event.organizationId).toBe(SEED_ORG_ID);
  });

  it('should accept zero jobId', () => {
    const event = new TsdbJobFailedEvent('inst-2', 0, 'scheduler', SEED_ORG_ID);
    expect(event.jobId).toBe(0);
  });
});
