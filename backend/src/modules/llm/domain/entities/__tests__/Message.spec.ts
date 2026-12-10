import { Message } from "../Message";

describe("Message", () => {
  const baseParams = {
    conversationId: "conv-123",
    role: "user" as const,
    content: "Hello, how can I troubleshoot my K8s pods?",
  };

  describe("create", () => {
    it("should create a user message with required fields", () => {
      // Act
      const msg = Message.create(baseParams);

      // Assert
      expect(msg.getId()).toBeTruthy();
      expect(msg.getConversationId()).toBe("conv-123");
      expect(msg.getRole()).toBe("user");
      expect(msg.getContent()).toBe(baseParams.content);
    });

    it("should assign a UUID as the message id", () => {
      const msg = Message.create(baseParams);

      expect(msg.getId()).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
      );
    });

    it("should set createdAt to approximately now", () => {
      const before = Date.now();
      const msg = Message.create(baseParams);
      const after = Date.now();

      expect(msg.getCreatedAt().getTime()).toBeGreaterThanOrEqual(before);
      expect(msg.getCreatedAt().getTime()).toBeLessThanOrEqual(after);
    });

    it("should carry optional fields when provided", () => {
      const msg = Message.create({
        ...baseParams,
        tokensUsed: 42,
        modelId: "claude-sonnet-4-6",
        latencyMs: 800,
        metadata: { source: "insight-generator" },
      });

      expect(msg.getTokensUsed()).toBe(42);
      expect(msg.getModelId()).toBe("claude-sonnet-4-6");
      expect(msg.getLatencyMs()).toBe(800);
      expect(msg.getMetadata()).toEqual({ source: "insight-generator" });
    });

    it("should leave optional fields undefined when not provided", () => {
      const msg = Message.create(baseParams);

      expect(msg.getTokensUsed()).toBeUndefined();
      expect(msg.getModelId()).toBeUndefined();
      expect(msg.getLatencyMs()).toBeUndefined();
      expect(msg.getMetadata()).toBeUndefined();
    });
  });

  describe("reconstitute", () => {
    it("should restore an existing message from stored props", () => {
      // Arrange
      const { MessageId } = require("../../value-objects/MessageId");
      const id = MessageId.create("stored-msg-id");
      const createdAt = new Date("2026-01-01T00:00:00Z");

      // Act
      const msg = Message.reconstitute({
        id,
        conversationId: "conv-999",
        role: "assistant",
        content: "Here is your answer.",
        tokensUsed: 100,
        modelId: "gpt-4.1",
        latencyMs: 1200,
        metadata: undefined,
        createdAt,
      });

      // Assert
      expect(msg.getId()).toBe("stored-msg-id");
      expect(msg.getRole()).toBe("assistant");
      expect(msg.getContent()).toBe("Here is your answer.");
      expect(msg.getCreatedAt()).toBe(createdAt);
    });
  });

  describe("role predicates", () => {
    it("isUserMessage returns true only for user role", () => {
      const userMsg = Message.create({ ...baseParams, role: "user" });
      const asstMsg = Message.create({ ...baseParams, role: "assistant" });
      const sysMsg = Message.create({ ...baseParams, role: "system" });

      expect(userMsg.isUserMessage()).toBe(true);
      expect(asstMsg.isUserMessage()).toBe(false);
      expect(sysMsg.isUserMessage()).toBe(false);
    });

    it("isAssistantMessage returns true only for assistant role", () => {
      const asstMsg = Message.create({ ...baseParams, role: "assistant" });
      expect(asstMsg.isAssistantMessage()).toBe(true);
      expect(Message.create({ ...baseParams, role: "user" }).isAssistantMessage()).toBe(false);
    });

    it("isSystemMessage returns true only for system role", () => {
      const sysMsg = Message.create({ ...baseParams, role: "system" });
      expect(sysMsg.isSystemMessage()).toBe(true);
      expect(Message.create({ ...baseParams, role: "user" }).isSystemMessage()).toBe(false);
    });
  });

  describe("getIdObject", () => {
    it("should return a MessageId value object", () => {
      const msg = Message.create(baseParams);
      const idObj = msg.getIdObject();

      expect(idObj.getValue()).toBe(msg.getId());
    });
  });
});
