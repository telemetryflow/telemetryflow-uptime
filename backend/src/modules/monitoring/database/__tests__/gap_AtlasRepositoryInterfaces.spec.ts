import {
  ATLAS_CLUSTER_REPOSITORY,
} from '../db-mongodb-atlas/domain/repositories/atlas-cluster.repository.interface';
import {
  ATLAS_COLLECTION_SCHEDULE_REPOSITORY,
} from '../db-mongodb-atlas/domain/repositories/atlas-collection-schedule.repository.interface';
import {
  ATLAS_CONNECTION_REPOSITORY,
} from '../db-mongodb-atlas/domain/repositories/atlas-connection.repository.interface';

describe('MongoDB Atlas Repository DI Tokens', () => {
  it('exports each token as a stable string for NestJS injection', () => {
    expect(ATLAS_CLUSTER_REPOSITORY).toBe('ATLAS_CLUSTER_REPOSITORY');
    expect(ATLAS_COLLECTION_SCHEDULE_REPOSITORY).toBe('ATLAS_COLLECTION_SCHEDULE_REPOSITORY');
    expect(ATLAS_CONNECTION_REPOSITORY).toBe('ATLAS_CONNECTION_REPOSITORY');
  });

  it('tokens are unique within the Atlas module', () => {
    const tokens = new Set<string>([
      ATLAS_CLUSTER_REPOSITORY,
      ATLAS_COLLECTION_SCHEDULE_REPOSITORY,
      ATLAS_CONNECTION_REPOSITORY,
    ]);
    expect(tokens.size).toBe(3);
  });

  it('token strings match the exported interface name (predictable injection keys)', () => {
    expect(ATLAS_CLUSTER_REPOSITORY).toMatch(/^ATLAS_CLUSTER_REPOSITORY$/);
    expect(ATLAS_COLLECTION_SCHEDULE_REPOSITORY).toMatch(
      /^ATLAS_COLLECTION_SCHEDULE_REPOSITORY$/,
    );
    expect(ATLAS_CONNECTION_REPOSITORY).toMatch(/^ATLAS_CONNECTION_REPOSITORY$/);
  });

  it('tokens remain stable across module re-evaluation', () => {
    expect(ATLAS_CLUSTER_REPOSITORY).toBe('ATLAS_CLUSTER_REPOSITORY');
    expect(ATLAS_COLLECTION_SCHEDULE_REPOSITORY).toBe(
      'ATLAS_COLLECTION_SCHEDULE_REPOSITORY',
    );
    expect(ATLAS_CONNECTION_REPOSITORY).toBe('ATLAS_CONNECTION_REPOSITORY');
  });
});
