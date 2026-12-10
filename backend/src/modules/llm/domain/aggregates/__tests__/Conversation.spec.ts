import { Conversation } from "../Conversation";
import { ConversationId } from "../../value-objects/ConversationId";
import { ModelConfig } from "../../value-objects/ModelConfig";
import { MessageId } from "../../value-objects/MessageId";
import { Message } from "../../entities/Message";

function makeCreateParams(
  overrides: Partial<Parameters<typeof Conversation.create>[0]> = {},
) {
  return {
    organizationId: "org-1",
    userId: "user-123",
    providerId: "provider-abc",
    contextType: "metrics" as const,
    ...overrides,
  };
}

describe("Conversation", () => {
  describe("create", () => {
    it("should create with required fields and sensible defaults", () => {
      // Act
      const conv = Conversation.create(makeCreateParams());

      // Assert
      expect(conv.getId()).toBeTruthy();
      expect(conv.getOrganizationId()).toBe("org-1");
      expect(conv.getUserId()).toBe("user-123");
      expect(conv.getProviderId()).toBe("provider-abc");
      expect(conv.getContextType()).toBe("metrics");
      expect(conv.getMessageCount()).toBe(0);
      expect(conv.getTotalTokensUsed()).toBe(0);
      expect(conv.isArchived()).toBe(false);
      expect(conv.getMessages()).toEqual([]);
    });

    it("should assign a UUID id", () => {
      const conv = Conversation.create(makeCreateParams());
      expect(conv.getId()).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
      );
    });

    it("should emit a ConversationStartedEvent on creation", () => {
      const conv = Conversation.create(makeCreateParams());
      expect(conv.domainEvents).toHaveLength(1);
    });

    it("should carry optional title and contextId when provided", () => {
      const conv = Conversation.create(
        makeCreateParams({ title: "Metrics Analysis", contextId: "svc-abc" }),
      );
      expect(conv.getTitle()).toBe("Metrics Analysis");
      expect(conv.getContextId()).toBe("svc-abc");
    });
  });

  describe("reconstitute", () => {
    it("should restore without emitting events", () => {
      const id = ConversationId.create("conv-existing");
      const now = new Date("2026-01-01");

      const conv = Conversation.reconstitute({
        id,
        organizationId: "org-2",
        userId: "user-99",
        providerId: "prov-99",
        title: "Restored Conv",
        contextType: "logs",
        contextId: undefined,
        metadata: undefined,
        messages: [],
        messageCount: 10,
        totalTokensUsed: 5000,
        lastMessageAt: now,
        isArchived: false,
        createdAt: now,
        updatedAt: now,
      });

      expect(conv.getId()).toBe("conv-existing");
      expect(conv.getMessageCount()).toBe(10);
      expect(conv.getTotalTokensUsed()).toBe(5000);
      expect(conv.domainEvents).toHaveLength(0);
    });
  });

  describe("addMessage", () => {
    it("should add a user message and increment messageCount", () => {
      const conv = Conversation.create(makeCreateParams());
      conv.clearEvents();

      const msg = conv.addMessage("user", "What is going on with my CPU?");

      expect(msg.getRole()).toBe("user");
      expect(msg.getContent()).toBe("What is going on with my CPU?");
      expect(conv.getMessageCount()).toBe(1);
      expect(conv.getMessages()).toHaveLength(1);
    });

    it("should accumulate tokensUsed when provided", () => {
      const conv = Conversation.create(makeCreateParams());
      conv.clearEvents();

      conv.addMessage("user", "Hello", { tokensUsed: 10 });
      conv.addMessage("assistant", "Hi there!", { tokensUsed: 15 });

      expect(conv.getTotalTokensUsed()).toBe(25);
    });

    it("should auto-generate title from first user message when title is absent", () => {
      const conv = Conversation.create(makeCreateParams());
      conv.clearEvents();

      conv.addMessage("user", "Show me the CPU usage trends");

      expect(conv.getTitle()).toBe("Show me the CPU usage trends");
    });

    it("should truncate auto-generated title at 50 chars", () => {
      const conv = Conversation.create(makeCreateParams());
      const longContent =
        "This is a very long message that exceeds fifty characters in total";

      conv.addMessage("user", longContent);

      expect(conv.getTitle()!.length).toBeLessThanOrEqual(53); // 50 + '...'
      expect(conv.getTitle()!.endsWith("...")).toBe(true);
    });

    it("should not overwrite an existing title on first message", () => {
      const conv = Conversation.create(
        makeCreateParams({ title: "Pre-set Title" }),
      );

      conv.addMessage("user", "Another message");

      expect(conv.getTitle()).toBe("Pre-set Title");
    });

    it("should emit a MessageSentEvent for each added message", () => {
      const conv = Conversation.create(makeCreateParams());
      conv.clearEvents();

      conv.addMessage("user", "First");
      conv.addMessage("assistant", "Second");

      expect(conv.domainEvents).toHaveLength(2);
    });

    it("should update lastMessageAt when message is added", () => {
      const conv = Conversation.create(makeCreateParams());
      const before = Date.now();

      conv.addMessage("user", "Hello");

      expect(conv.getLastMessageAt()!.getTime()).toBeGreaterThanOrEqual(before);
    });

    it("should return a copy of messages array (immutable snapshot)", () => {
      const conv = Conversation.create(makeCreateParams());
      conv.addMessage("user", "A");

      const snapshot = conv.getMessages();
      snapshot.push(undefined as any); // mutate the copy

      expect(conv.getMessages()).toHaveLength(1); // original unaffected
    });
  });

  describe("setMessages", () => {
    it("should replace messages and update messageCount", () => {
      const conv = Conversation.create(makeCreateParams());
      conv.addMessage("user", "Old msg");

      const replacement = [
        Message.create({
          conversationId: conv.getId(),
          role: "user",
          content: "Replacement",
        }),
      ];

      conv.setMessages(replacement);

      expect(conv.getMessageCount()).toBe(1);
      expect(conv.getMessages()[0].getContent()).toBe("Replacement");
    });
  });

  describe("updateTitle", () => {
    it("should update the title", () => {
      const conv = Conversation.create(makeCreateParams({ title: "Old" }));

      conv.updateTitle("New Title");

      expect(conv.getTitle()).toBe("New Title");
    });

    it("should trim the new title", () => {
      const conv = Conversation.create(makeCreateParams());
      conv.updateTitle("  Padded  ");

      expect(conv.getTitle()).toBe("Padded");
    });

    it("should not update when title is empty", () => {
      const conv = Conversation.create(makeCreateParams({ title: "Keep Me" }));
      conv.updateTitle("");

      expect(conv.getTitle()).toBe("Keep Me");
    });
  });

  describe("archive / unarchive", () => {
    it("should toggle the archived state", () => {
      const conv = Conversation.create(makeCreateParams());

      conv.archive();
      expect(conv.isArchived()).toBe(true);

      conv.unarchive();
      expect(conv.isArchived()).toBe(false);
    });
  });

  describe("clearEvents", () => {
    it("should empty the domain events list", () => {
      const conv = Conversation.create(makeCreateParams());
      expect(conv.domainEvents.length).toBeGreaterThan(0);

      conv.clearEvents();
      expect(conv.domainEvents).toHaveLength(0);
    });
  });
});
