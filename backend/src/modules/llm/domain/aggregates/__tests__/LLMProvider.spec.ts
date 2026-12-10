import { LLMProvider } from "../LLMProvider";
import { ProviderType } from "../../value-objects/ProviderType";
import { EncryptedApiKey } from "../../value-objects/EncryptedApiKey";
import { LLMProviderId } from "../../value-objects/LLMProviderId";
import { ModelConfig } from "../../value-objects/ModelConfig";

function makeApiKey(
  val = "enc-payload-abc",
  hint = "sk-12...xyz9",
): EncryptedApiKey {
  return EncryptedApiKey.create(val, hint);
}

function makeCreateParams(
  overrides: Partial<Parameters<typeof LLMProvider.create>[0]> = {},
) {
  return {
    organizationId: "org-1",
    name: "Anthropic Provider",
    providerType: ProviderType.anthropic(),
    encryptedApiKey: makeApiKey(),
    modelId: "claude-sonnet-4-6",
    createdBy: "user-uuid-1",
    ...overrides,
  };
}

describe("LLMProvider", () => {
  describe("create", () => {
    it("should create a provider with all required fields", () => {
      // Act
      const provider = LLMProvider.create(makeCreateParams());

      // Assert
      expect(provider.getId()).toBeTruthy();
      expect(provider.getOrganizationId()).toBe("org-1");
      expect(provider.getName()).toBe("Anthropic Provider");
      expect(provider.getModelId()).toBe("claude-sonnet-4-6");
      expect(provider.getCreatedBy()).toBe("user-uuid-1");
    });

    it("should start active, not default, with zero usageCount", () => {
      const provider = LLMProvider.create(makeCreateParams());

      expect(provider.isActive()).toBe(true);
      expect(provider.isDefault()).toBe(false);
      expect(provider.getUsageCount()).toBe(0);
      expect(provider.getLastUsedAt()).toBeUndefined();
    });

    it("should use the provider type's default base URL when none supplied", () => {
      const provider = LLMProvider.create(makeCreateParams());

      expect(provider.getBaseUrl()).toBe("https://api.anthropic.com");
    });

    it("should use a custom base URL when supplied", () => {
      const provider = LLMProvider.create(
        makeCreateParams({ baseUrl: "https://custom.endpoint.com" }),
      );

      expect(provider.getBaseUrl()).toBe("https://custom.endpoint.com");
    });

    it("should emit a LLMProviderCreatedEvent on creation", () => {
      const provider = LLMProvider.create(makeCreateParams());

      expect(provider.domainEvents).toHaveLength(1);
    });

    it("should set isDefault to true when specified", () => {
      const provider = LLMProvider.create(makeCreateParams({ isDefault: true }));

      expect(provider.isDefault()).toBe(true);
    });
  });

  describe("reconstitute", () => {
    it("should restore a provider without emitting events", () => {
      // Arrange
      const id = LLMProviderId.create("existing-id");
      const now = new Date("2026-01-01T00:00:00Z");

      // Act
      const provider = LLMProvider.reconstitute({
        id,
        organizationId: "org-2",
        name: "Restored Provider",
        providerType: ProviderType.openai(),
        encryptedApiKey: makeApiKey(),
        modelId: "gpt-4.1",
        modelConfig: ModelConfig.default(),
        isDefault: false,
        isActive: true,
        lastUsedAt: now,
        usageCount: 50,
        createdBy: "admin",
        createdAt: now,
        updatedAt: now,
      });

      // Assert
      expect(provider.getId()).toBe("existing-id");
      expect(provider.getUsageCount()).toBe(50);
      expect(provider.domainEvents).toHaveLength(0); // no events on reconstitute
    });
  });

  describe("updateName", () => {
    it("should update the name and emit an updated event", () => {
      const provider = LLMProvider.create(makeCreateParams());
      provider.clearEvents();

      provider.updateName("New Name");

      expect(provider.getName()).toBe("New Name");
      expect(provider.domainEvents).toHaveLength(1);
    });

    it("should trim whitespace from the new name", () => {
      const provider = LLMProvider.create(makeCreateParams());
      provider.updateName("  Trimmed  ");

      expect(provider.getName()).toBe("Trimmed");
    });

    it("should not update when name is empty", () => {
      const provider = LLMProvider.create(makeCreateParams());
      provider.clearEvents();
      const originalName = provider.getName();

      provider.updateName("");

      expect(provider.getName()).toBe(originalName);
      expect(provider.domainEvents).toHaveLength(0);
    });
  });

  describe("updateApiKey", () => {
    it("should replace the encrypted API key and emit an event", () => {
      const provider = LLMProvider.create(makeCreateParams());
      provider.clearEvents();

      const newKey = makeApiKey("new-enc-payload", "sk-ne...wkey");
      provider.updateApiKey(newKey);

      expect(provider.getEncryptedApiKey().getValue()).toBe("new-enc-payload");
      expect(provider.domainEvents).toHaveLength(1);
    });
  });

  describe("updateModel", () => {
    it("should change the model id", () => {
      const provider = LLMProvider.create(makeCreateParams());
      provider.clearEvents();

      provider.updateModel("claude-haiku-4-5");

      expect(provider.getModelId()).toBe("claude-haiku-4-5");
      expect(provider.domainEvents).toHaveLength(1);
    });
  });

  describe("setAsDefault / unsetAsDefault", () => {
    it("should toggle the default flag", () => {
      const provider = LLMProvider.create(makeCreateParams());

      provider.setAsDefault();
      expect(provider.isDefault()).toBe(true);

      provider.unsetAsDefault();
      expect(provider.isDefault()).toBe(false);
    });
  });

  describe("activate / deactivate", () => {
    it("should toggle the active flag and emit events", () => {
      const provider = LLMProvider.create(makeCreateParams());
      provider.clearEvents();

      provider.deactivate();
      expect(provider.isActive()).toBe(false);
      expect(provider.domainEvents).toHaveLength(1);

      provider.clearEvents();
      provider.activate();
      expect(provider.isActive()).toBe(true);
      expect(provider.domainEvents).toHaveLength(1);
    });
  });

  describe("recordUsage", () => {
    it("should increment usageCount and set lastUsedAt", () => {
      const provider = LLMProvider.create(makeCreateParams());
      const before = Date.now();

      provider.recordUsage();
      provider.recordUsage();

      const after = Date.now();

      expect(provider.getUsageCount()).toBe(2);
      expect(provider.getLastUsedAt()!.getTime()).toBeGreaterThanOrEqual(before);
      expect(provider.getLastUsedAt()!.getTime()).toBeLessThanOrEqual(after);
    });
  });

  describe("clearEvents", () => {
    it("should empty the domain events list", () => {
      const provider = LLMProvider.create(makeCreateParams());
      expect(provider.domainEvents.length).toBeGreaterThan(0);

      provider.clearEvents();
      expect(provider.domainEvents).toHaveLength(0);
    });
  });

  describe("getApiKeyHint", () => {
    it("should delegate to EncryptedApiKey.getHint()", () => {
      const provider = LLMProvider.create(
        makeCreateParams({ encryptedApiKey: makeApiKey("enc", "sk-12...abc") }),
      );

      expect(provider.getApiKeyHint()).toBe("sk-12...abc");
    });
  });
});
