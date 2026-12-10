import { ConnectionConfig } from '../db-cockroachdb/domain/value-objects/ConnectionConfig';
import { InstanceId } from '../db-cockroachdb/domain/value-objects/InstanceId';
import { TSDB_INSTANCE_REPOSITORY, TSDB_METRICS_REPOSITORY } from '../db-timescaledb/domain/repositories/tokens';

describe('CockroachDB ConnectionConfig', () => {
  it('should set defaults', () => {
    const config = new ConnectionConfig('localhost');
    expect(config.host).toBe('localhost');
    expect(config.sqlPort).toBe(26257);
    expect(config.adminPort).toBe(8080);
    expect(config.clusterName).toBeUndefined();
    expect(config.tlsEnabled).toBe(false);
  });

  it('should set all custom values', () => {
    const config = new ConnectionConfig('node1.cluster', 26258, 8081, 'prod-cluster', true);
    expect(config.host).toBe('node1.cluster');
    expect(config.sqlPort).toBe(26258);
    expect(config.adminPort).toBe(8081);
    expect(config.clusterName).toBe('prod-cluster');
    expect(config.tlsEnabled).toBe(true);
  });
});

describe('CockroachDB InstanceId', () => {
  it('should store value', () => {
    const id = new InstanceId('test-id-1');
    expect(id.getValue()).toBe('test-id-1');
  });

  it('should throw on empty value', () => {
    expect(() => new InstanceId('')).toThrow('InstanceId cannot be empty');
  });

  it('equals returns true for same value', () => {
    const a = new InstanceId('id-1');
    const b = new InstanceId('id-1');
    expect(a.equals(b)).toBe(true);
  });

  it('equals returns false for different value', () => {
    const a = new InstanceId('id-1');
    const b = new InstanceId('id-2');
    expect(a.equals(b)).toBe(false);
  });
});

describe('TimescaleDB repository tokens', () => {
  it('should export unique symbols', () => {
    expect(typeof TSDB_INSTANCE_REPOSITORY).toBe('symbol');
    expect(typeof TSDB_METRICS_REPOSITORY).toBe('symbol');
    expect(TSDB_INSTANCE_REPOSITORY).not.toBe(TSDB_METRICS_REPOSITORY);
  });
});
