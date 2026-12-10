import {
  IRetentionPolicyRepository,
  RETENTION_POLICY_REPOSITORY,
} from '../IRetentionPolicyRepository';

/**
 * Contract tests for IRetentionPolicyRepository.
 *
 * This spec documents and enforces the interface contract. It verifies that:
 * - The injection token is a Symbol
 * - A conforming mock satisfies TypeScript's structural typing at runtime
 */
describe('IRetentionPolicyRepository contract', () => {
  it('RETENTION_POLICY_REPOSITORY is a Symbol', () => {
    expect(typeof RETENTION_POLICY_REPOSITORY).toBe('symbol');
  });

  it('RETENTION_POLICY_REPOSITORY has the expected description', () => {
    expect(RETENTION_POLICY_REPOSITORY.toString()).toContain('IRetentionPolicyRepository');
  });

  describe('mock implementation satisfies the interface', () => {
    // Build a mock that TypeScript accepts as IRetentionPolicyRepository
    const mockRepo: IRetentionPolicyRepository = {
      save: jest.fn(),
      findById: jest.fn(),
      findByOrganizationId: jest.fn(),
      findByDataType: jest.fn(),
      findDefaultPolicies: jest.fn(),
      findActivePolicies: jest.fn(),
      findAll: jest.fn(),
      delete: jest.fn(),
      exists: jest.fn(),
      existsByNameAndOrganization: jest.fn(),
    };

    it('exposes a save method', () => {
      expect(typeof mockRepo.save).toBe('function');
    });

    it('exposes findById, findByOrganizationId, findByDataType', () => {
      expect(typeof mockRepo.findById).toBe('function');
      expect(typeof mockRepo.findByOrganizationId).toBe('function');
      expect(typeof mockRepo.findByDataType).toBe('function');
    });

    it('exposes findDefaultPolicies, findActivePolicies, findAll', () => {
      expect(typeof mockRepo.findDefaultPolicies).toBe('function');
      expect(typeof mockRepo.findActivePolicies).toBe('function');
      expect(typeof mockRepo.findAll).toBe('function');
    });

    it('exposes delete and exists', () => {
      expect(typeof mockRepo.delete).toBe('function');
      expect(typeof mockRepo.exists).toBe('function');
    });

    it('exposes existsByNameAndOrganization', () => {
      expect(typeof mockRepo.existsByNameAndOrganization).toBe('function');
    });
  });
});
