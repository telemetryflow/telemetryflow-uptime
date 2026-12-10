import { Conversation } from '../domain/aggregates/Conversation';

describe('Conversation aggregate', () => {
  describe('create()', () => {
    it('should create a conversation with empty messages and emit ConversationStartedEvent', () => {
      const conv = Conversation.create({
        organizationId: 'org-1',
        userId: 'user-1',
        providerId: 'provider-claude',
        contextType: 'uptime',
      });

      expect(conv.getOrganizationId()).toBe('org-1');
      expect(conv.getUserId()).toBe('user-1');
      expect(conv.getProviderId()).toBe('provider-claude');
      expect(conv.getContextType()).toBe('uptime');
      expect(conv.getMessageCount()).toBe(0);
      expect(conv.getTotalTokensUsed()).toBe(0);
      expect(conv.isArchived()).toBe(false);
      expect(conv.domainEvents).toHaveLength(1);
      expect((conv.domainEvents[0] as any).constructor.name).toBe('ConversationStartedEvent');
    });

    it('should generate a UUID id', () => {
      const conv = Conversation.create({
        organizationId: 'org-1',
        userId: 'user-1',
        providerId: 'prov-1',
        contextType: 'alerts',
      });
      expect(conv.getId()).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
      );
    });

    it('should store optional title and metadata', () => {
      const conv = Conversation.create({
        organizationId: 'org-1',
        userId: 'user-1',
        providerId: 'prov-1',
        contextType: 'alerts',
        title: 'My Chat',
        metadata: { source: 'dashboard' },
      });
      expect(conv.getTitle()).toBe('My Chat');
      expect(conv.getMetadata()).toEqual({ source: 'dashboard' });
    });
  });

  describe('addMessage()', () => {
    let conv: Conversation;
    beforeEach(() => {
      conv = Conversation.create({
        organizationId: 'org-1',
        userId: 'user-1',
        providerId: 'prov-1',
        contextType: 'uptime',
      });
      conv.clearEvents();
    });

    it('should increment message count and update lastMessageAt', () => {
      const before = Date.now();
      conv.addMessage('user', 'Hello');
      expect(conv.getMessageCount()).toBe(1);
      expect(conv.getLastMessageAt()!.getTime()).toBeGreaterThanOrEqual(before);
    });

    it('should accumulate totalTokensUsed', () => {
      conv.addMessage('user', 'Hello', { tokensUsed: 10 });
      conv.addMessage('assistant', 'Hi there', { tokensUsed: 20 });
      expect(conv.getTotalTokensUsed()).toBe(30);
    });

    it('should auto-generate title from first user message when title is not set', () => {
      conv.addMessage('user', 'Explain why CPU usage is high on web-1');
      expect(conv.getTitle()).toBeTruthy();
      expect(conv.getTitle()!.length).toBeGreaterThan(0);
    });

    it('should not overwrite an existing title with auto-generation', () => {
      conv.updateTitle('Pre-set Title');
      conv.addMessage('user', 'First message');
      expect(conv.getTitle()).toBe('Pre-set Title');
    });

    it('should emit MessageSentEvent for each message', () => {
      conv.addMessage('user', 'msg1');
      conv.addMessage('assistant', 'reply1');
      expect(conv.domainEvents).toHaveLength(2);
      expect((conv.domainEvents[0] as any).constructor.name).toBe('MessageSentEvent');
    });

    it('should return the created Message object', () => {
      const msg = conv.addMessage('user', 'Test content', { tokensUsed: 5, modelId: 'claude-3' });
      expect(msg).toBeDefined();
      expect(msg.getContent()).toBe('Test content');
      expect(msg.getRole()).toBe('user');
    });
  });

  describe('updateTitle()', () => {
    it('should update title with trimmed string', () => {
      const conv = Conversation.create({
        organizationId: 'org-1', userId: 'u', providerId: 'p', contextType: 'alerts',
      });
      conv.updateTitle('  New Title  ');
      expect(conv.getTitle()).toBe('New Title');
    });

    it('should not update title with empty string', () => {
      const conv = Conversation.create({
        organizationId: 'org-1', userId: 'u', providerId: 'p', contextType: 'alerts',
        title: 'Original',
      });
      conv.updateTitle('');
      expect(conv.getTitle()).toBe('Original');
    });
  });

  describe('getMessages()', () => {
    it('should return a copy of the messages array to preserve immutability', () => {
      const conv = Conversation.create({
        organizationId: 'org-1', userId: 'u', providerId: 'p', contextType: 'uptime',
      });
      conv.addMessage('user', 'msg');
      const msgs = conv.getMessages();
      msgs.push({} as any);
      expect(conv.getMessageCount()).toBe(1);
    });
  });

  describe('clearEvents()', () => {
    it('should clear all accumulated domain events', () => {
      const conv = Conversation.create({
        organizationId: 'org-1', userId: 'u', providerId: 'p', contextType: 'alerts',
      });
      expect(conv.domainEvents).toHaveLength(1);
      conv.clearEvents();
      expect(conv.domainEvents).toHaveLength(0);
    });
  });
});
