/**
 * Contract test for IConversationRepository.
 *
 * Since IConversationRepository is a TypeScript interface there is no runtime
 * class to instantiate. This file verifies:
 *  - A hand-written mock can satisfy the interface (TypeScript compile-time)
 *  - The symbol CONVERSATION_REPOSITORY is exported and is a Symbol
 *  - The expected method names are present on the interface shape
 */

import {
  IConversationRepository,
  CONVERSATION_REPOSITORY,
  FindConversationsOptions,
  FindConversationsResult,
} from "../IConversationRepository";
import { Conversation } from "../../aggregates/Conversation";
import type { ContextType } from "../../aggregates/Conversation";

// ── Minimal mock implementation ───────────────────────────────────────────────

class MockConversationRepository implements IConversationRepository {
  findById = jest.fn<Promise<Conversation | null>, [string]>();
  findByIdWithMessages = jest.fn<Promise<Conversation | null>, [string]>();
  findByUser = jest.fn<
    Promise<FindConversationsResult>,
    [string, string, FindConversationsOptions?]
  >();
  findByContext = jest.fn<
    Promise<Conversation[]>,
    [string, ContextType, string?]
  >();
  save = jest.fn<Promise<void>, [Conversation]>();
  delete = jest.fn<Promise<void>, [string]>();
  countByUser = jest.fn<Promise<number>, [string, string]>();
  getTotalTokensUsed = jest.fn<Promise<number>, [string, string, Date?]>();
}

// ─────────────────────────────────────────────────────────────────────────────

describe("IConversationRepository", () => {
  let repo: IConversationRepository;

  beforeEach(() => {
    repo = new MockConversationRepository();
  });

  describe("CONVERSATION_REPOSITORY symbol", () => {
    it("should export a Symbol", () => {
      expect(typeof CONVERSATION_REPOSITORY).toBe("symbol");
    });

    it("should have a descriptive description", () => {
      expect(String(CONVERSATION_REPOSITORY)).toContain(
        "CONVERSATION_REPOSITORY",
      );
    });
  });

  describe("findById", () => {
    it("should return a conversation when found", async () => {
      // Arrange
      const conv = Conversation.create({
        organizationId: "org-1",
        userId: "user-1",
        providerId: "prov-1",
        contextType: "uptime",
      });
      (repo.findById as jest.Mock).mockResolvedValue(conv);

      // Act
      const result = await repo.findById(conv.getId());

      // Assert
      expect(result).toBe(conv);
      expect(repo.findById).toHaveBeenCalledWith(conv.getId());
    });

    it("should return null when not found", async () => {
      (repo.findById as jest.Mock).mockResolvedValue(null);

      const result = await repo.findById("non-existent");

      expect(result).toBeNull();
    });
  });

  describe("findByUser", () => {
    it("should return items and total count", async () => {
      const mockResult: FindConversationsResult = { items: [], total: 0 };
      (repo.findByUser as jest.Mock).mockResolvedValue(mockResult);

      const result = await repo.findByUser("org-1", "user-1");

      expect(result).toEqual({ items: [], total: 0 });
    });

    it("should accept optional FindConversationsOptions", async () => {
      (repo.findByUser as jest.Mock).mockResolvedValue({ items: [], total: 0 });

      await repo.findByUser("org-1", "user-1", {
        page: 2,
        pageSize: 20,
        contextType: "alerts",
        isArchived: false,
        search: "cpu",
      });

      expect(repo.findByUser).toHaveBeenCalledWith("org-1", "user-1", {
        page: 2,
        pageSize: 20,
        contextType: "alerts",
        isArchived: false,
        search: "cpu",
      });
    });
  });

  describe("save", () => {
    it("should call save with a Conversation instance", async () => {
      (repo.save as jest.Mock).mockResolvedValue(undefined);
      const conv = Conversation.create({
        organizationId: "org-1",
        userId: "user-1",
        providerId: "prov-1",
        contextType: "audit",
      });

      await repo.save(conv);

      expect(repo.save).toHaveBeenCalledWith(conv);
    });
  });

  describe("countByUser", () => {
    it("should return a number", async () => {
      (repo.countByUser as jest.Mock).mockResolvedValue(7);

      const count = await repo.countByUser("org-1", "user-1");

      expect(count).toBe(7);
    });
  });

  describe("getTotalTokensUsed", () => {
    it("should accept optional since date", async () => {
      (repo.getTotalTokensUsed as jest.Mock).mockResolvedValue(12345);
      const since = new Date("2026-01-01");

      const total = await repo.getTotalTokensUsed("org-1", "user-1", since);

      expect(total).toBe(12345);
      expect(repo.getTotalTokensUsed).toHaveBeenCalledWith(
        "org-1",
        "user-1",
        since,
      );
    });
  });

  describe("delete", () => {
    it("should call delete with the conversation id", async () => {
      (repo.delete as jest.Mock).mockResolvedValue(undefined);

      await repo.delete("conv-to-delete");

      expect(repo.delete).toHaveBeenCalledWith("conv-to-delete");
    });
  });
});
