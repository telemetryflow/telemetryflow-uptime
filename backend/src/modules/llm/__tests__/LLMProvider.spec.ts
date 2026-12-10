import { LLMProvider } from '../domain/aggregates/LLMProvider';
import { ProviderType } from '../domain/value-objects/ProviderType';
import { EncryptedApiKey } from '../domain/value-objects/EncryptedApiKey';

function makeApiKey(value = 'enc-abc123', hint = 'sk-...4321'): EncryptedApiKey {
  return EncryptedApiKey.create(value, hint);
}

function createProvider(overrides: Partial<Parameters<typeof LLMProvider.create>[0]> = {}): LLMProvider {
  return LLMProvider.create({
    organizationId: 'org-1',
    name: 'Claude Provider',
    providerType: ProviderType.anthropic(),
    encryptedApiKey: makeApiKey(),
    modelId: 'claude-sonnet-4-6',
    createdBy: 'user-1',
    isDefault: false,
    ...overrides,
  });
}

describe('LLMProvider aggregate', () => {
  describe('create()', () => {
    it('should create an active provider emitting LLMProviderCreatedEvent', () => {
      const provider = createProvider();
      expect(provider.isActive()).toBe(true);
      expect(provider.isDefault()).toBe(false);
      expect(provider.getUsageCount()).toBe(0);
      expect(provider.domainEvents).toHaveLength(1);
      expect((provider.domainEvents[0] as any).constructor.name).toBe('LLMProviderCreatedEvent');
    });

    it('should store organizationId, name, modelId, and createdBy', () => {
      const provider = createProvider();
      expect(provider.getOrganizationId()).toBe('org-1');
      expect(provider.getName()).toBe('Claude Provider');
      expect(provider.getModelId()).toBe('claude-sonnet-4-6');
      expect(provider.getCreatedBy()).toBe('user-1');
    });

    it('should assign isDefault=true when specified', () => {
      const provider = createProvider({ isDefault: true });
      expect(provider.isDefault()).toBe(true);
    });
  });

  describe('updateName()', () => {
    it('should update name and emit LLMProviderUpdatedEvent', () => {
      const provider = createProvider();
      provider.clearEvents();
      provider.updateName('New Name');
      expect(provider.getName()).toBe('New Name');
      expect(provider.domainEvents).toHaveLength(1);
      expect((provider.domainEvents[0] as any).constructor.name).toBe('LLMProviderUpdatedEvent');
    });

    it('should ignore empty name updates', () => {
      const provider = createProvider();
      provider.clearEvents();
      provider.updateName('');
      expect(provider.getName()).toBe('Claude Provider');
      expect(provider.domainEvents).toHaveLength(0);
    });
  });

  describe('updateModel()', () => {
    it('should update modelId', () => {
      const provider = createProvider();
      provider.updateModel('claude-opus-4-5');
      expect(provider.getModelId()).toBe('claude-opus-4-5');
    });

    it('should ignore empty modelId', () => {
      const provider = createProvider();
      provider.updateModel('  ');
      expect(provider.getModelId()).toBe('claude-sonnet-4-6');
    });
  });

  describe('activate() and deactivate()', () => {
    it('should deactivate and then reactivate a provider', () => {
      const provider = createProvider();
      provider.deactivate();
      expect(provider.isActive()).toBe(false);
      provider.activate();
      expect(provider.isActive()).toBe(true);
    });
  });

  describe('setAsDefault() and unsetAsDefault()', () => {
    it('should toggle default flag', () => {
      const provider = createProvider({ isDefault: false });
      provider.setAsDefault();
      expect(provider.isDefault()).toBe(true);
      provider.unsetAsDefault();
      expect(provider.isDefault()).toBe(false);
    });
  });

  describe('recordUsage()', () => {
    it('should increment usageCount and update lastUsedAt', () => {
      const provider = createProvider();
      const before = Date.now();
      provider.recordUsage();
      provider.recordUsage();
      expect(provider.getUsageCount()).toBe(2);
      expect(provider.getLastUsedAt()!.getTime()).toBeGreaterThanOrEqual(before);
    });
  });

  describe('updateApiKey()', () => {
    it('should replace encrypted api key', () => {
      const provider = createProvider();
      const newKey = makeApiKey('enc-new', 'sk-...9999');
      provider.updateApiKey(newKey);
      expect(provider.getEncryptedApiKey().getValue()).toBe('enc-new');
      expect(provider.getApiKeyHint()).toBe('sk-...9999');
    });
  });

  describe('EncryptedApiKey value object', () => {
    it('should generate hint from raw key', () => {
      const hint = EncryptedApiKey.generateHint('sk-ant-1234567890abcd');
      expect(hint).toMatch(/^sk-an\.\.\./);
    });

    it('should return *** for short keys', () => {
      expect(EncryptedApiKey.generateHint('short')).toBe('***');
    });

    it('should throw on empty encryptedValue', () => {
      expect(() => EncryptedApiKey.create('', 'hint')).toThrow('Encrypted API key value cannot be empty');
    });

    it('should throw on empty hint', () => {
      expect(() => EncryptedApiKey.create('value', '')).toThrow('API key hint cannot be empty');
    });
  });
});
