import {
  EnvironmentTypeEnum,
  EnvironmentType,
} from '../db-inventory/domain/value-objects/EnvironmentType';
import {
  INSTANCE_TAG_REPOSITORY,
} from '../db-inventory/domain/repositories/IInstanceTagRepository';

describe('EnvironmentType Value Object', () => {
  it('exposes all four supported environments', () => {
    expect(EnvironmentTypeEnum.PRODUCTION).toBe('production');
    expect(EnvironmentTypeEnum.STAGING).toBe('staging');
    expect(EnvironmentTypeEnum.DEVELOPMENT).toBe('development');
    expect(EnvironmentTypeEnum.TEST).toBe('test');
  });

  it('alias type resolves to the enum (compile-time contract)', () => {
    const sample: EnvironmentType = EnvironmentTypeEnum.PRODUCTION;
    expect(sample).toBe('production');
  });

  it('can be used as a record key for environment-scoped configuration', () => {
    const retention: Record<EnvironmentType, number> = {
      production: 90,
      staging: 14,
      development: 3,
      test: 1,
    };

    expect(retention[EnvironmentTypeEnum.PRODUCTION]).toBe(90);
    expect(retention[EnvironmentTypeEnum.STAGING]).toBe(14);
    expect(retention[EnvironmentTypeEnum.DEVELOPMENT]).toBe(3);
    expect(retention[EnvironmentTypeEnum.TEST]).toBe(1);
  });

  it('is backwards compatible with plain string comparisons', () => {
    expect(EnvironmentTypeEnum.PRODUCTION).toBe('production');
    expect(EnvironmentTypeEnum.DEVELOPMENT === 'development').toBe(true);
  });
});

describe('IInstanceTagRepository DI Token', () => {
  it('exports a stable string token for NestJS injection', () => {
    expect(INSTANCE_TAG_REPOSITORY).toBe('IInstanceTagRepository');
    expect(typeof INSTANCE_TAG_REPOSITORY).toBe('string');
  });
});
