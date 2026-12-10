import { AtlasCredentials } from '../db-mongodb-atlas/domain/value-objects/atlas-credentials.vo';
import { AtlasMeasurement } from '../db-mongodb-atlas/domain/value-objects/atlas-measurement.vo';
import { CollectionInterval } from '../db-mongodb-atlas/domain/value-objects/collection-interval.vo';

describe('AtlasCredentials VO', () => {
  it('valid credentials', () => {
    const cred = new AtlasCredentials('abcdefgh', 'enc-key', 'iv-value', 'tag-value');
    expect(cred.publicKey).toBe('abcdefgh');
    expect(cred.encryptedPrivateKey).toBe('enc-key');
    expect(cred.iv).toBe('iv-value');
    expect(cred.authTag).toBe('tag-value');
  });

  it('throws on short public key', () => {
    expect(() => new AtlasCredentials('short', 'enc', 'iv', 'tag')).toThrow();
  });

  it('throws on missing encrypted private key', () => {
    expect(() => new AtlasCredentials('abcdefghlong', '', 'iv', 'tag')).toThrow();
  });

  it('throws on missing iv', () => {
    expect(() => new AtlasCredentials('abcdefghlong', 'enc', '', 'tag')).toThrow();
  });

  it('throws on missing authTag', () => {
    expect(() => new AtlasCredentials('abcdefghlong', 'enc', 'iv', '')).toThrow();
  });
});

describe('AtlasMeasurement VO', () => {
  it('valid measurement', () => {
    const ts = new Date();
    const m = new AtlasMeasurement('cpu_norm', 50.5, 'percent', ts);
    expect(m.name).toBe('cpu_norm');
    expect(m.value).toBe(50.5);
    expect(m.units).toBe('percent');
    expect(m.timestamp).toBe(ts);
  });

  it('throws on empty name', () => {
    expect(() => new AtlasMeasurement('', 50, '%', new Date())).toThrow();
  });

  it('throws on null value', () => {
    expect(() => new AtlasMeasurement('cpu', null as any, '%', new Date())).toThrow();
  });

  it('throws on undefined value', () => {
    expect(() => new AtlasMeasurement('cpu', undefined as any, '%', new Date())).toThrow();
  });

  it('throws on missing timestamp', () => {
    expect(() => new AtlasMeasurement('cpu', 50, '%', undefined as any)).toThrow();
  });
});

describe('CollectionInterval VO', () => {
  it('valid interval', () => {
    const ci = new CollectionInterval(60);
    expect(ci.seconds).toBe(60);
  });

  it('valid at upper bound', () => {
    const ci = new CollectionInterval(86400);
    expect(ci.seconds).toBe(86400);
  });

  it('throws below minimum', () => {
    expect(() => new CollectionInterval(59)).toThrow();
  });

  it('throws above maximum', () => {
    expect(() => new CollectionInterval(86401)).toThrow();
  });
});

describe('AtlasCollectionScheduleEntity', () => {
  it('is a TypeORM entity (class exists)', () => {
    const { AtlasCollectionScheduleEntity } = require('../domain/entities/atlas-collection-schedule.entity');
    expect(AtlasCollectionScheduleEntity).toBeDefined();
  });
});
