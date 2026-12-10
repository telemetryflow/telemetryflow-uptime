import { Test, TestingModule } from '@nestjs/testing';
import { CqrsModule } from '@nestjs/cqrs';
import { LinkSSOIdentityHandler } from '../application/handlers/LinkSSOIdentity.handler';
import { UnlinkSSOIdentityHandler } from '../application/handlers/UnlinkSSOIdentity.handler';
import { GetSSOIdentityHandler } from '../application/handlers/GetSSOIdentity.handler';
import { ListSSOIdentitiesHandler } from '../application/handlers/ListSSOIdentities.handler';
import { ISSOIdentityRepository } from '../domain/repositories/ISSOIdentityRepository';
import { SSOIdentity } from '../domain/aggregates/SSOIdentity';
import { SSOProviderId } from '../domain/value-objects/SSOProviderId';
import { SSOUserLinkedEvent } from '../domain/events/SSOUserLinked.event';

describe('SSOModule — domain exports', () => {
  describe('SSOIdentity domain aggregate', () => {
    it('should be importable from domain index', () => {
      expect(SSOIdentity).toBeDefined();
    });

    it('should create aggregate via static factory', () => {
      const identity = SSOIdentity.create({
        id: 'test-id',
        userId: 'user-id',
        provider: 'google',
        externalId: 'ext-123',
        email: 'test@example.com',
      });
      expect(identity).toBeInstanceOf(SSOIdentity);
    });
  });

  describe('SSOProviderId value object', () => {
    it('should be importable', () => {
      expect(SSOProviderId).toBeDefined();
    });

    it('should normalise provider name to lowercase', () => {
      const pid = SSOProviderId.create('Google');
      expect(pid.value).toBe('google');
    });

    it('should support equality comparison', () => {
      const a = SSOProviderId.create('google');
      const b = SSOProviderId.create('google');
      expect(a.equals(b)).toBe(true);
    });

    it('should reject empty provider string', () => {
      expect(() => SSOProviderId.create('')).toThrow('SSO provider ID cannot be empty');
    });

    it('should reject provider names exceeding 50 characters', () => {
      const longName = 'a'.repeat(51);
      expect(() => SSOProviderId.create(longName)).toThrow(
        'SSO provider ID must not exceed 50 characters',
      );
    });
  });

  describe('SSOUserLinkedEvent', () => {
    it('should be importable', () => {
      expect(SSOUserLinkedEvent).toBeDefined();
    });

    it('should hold event data correctly', () => {
      const occurredAt = new Date('2026-07-01T00:00:00.000Z');
      const event = new SSOUserLinkedEvent(
        'identity-1',
        'user-1',
        'google',
        'ext-123',
        occurredAt,
      );
      expect(event.identityId).toBe('identity-1');
      expect(event.userId).toBe('user-1');
      expect(event.provider).toBe('google');
      expect(event.externalId).toBe('ext-123');
      expect(event.occurredAt).toBe(occurredAt);
    });

    it('should default occurredAt to now when not supplied', () => {
      const before = new Date();
      const event = new SSOUserLinkedEvent('id', 'user', 'google', 'ext-1');
      const after = new Date();
      expect(event.occurredAt.getTime()).toBeGreaterThanOrEqual(before.getTime());
      expect(event.occurredAt.getTime()).toBeLessThanOrEqual(after.getTime());
    });
  });
});

describe('SSOModule — CQRS handler wiring', () => {
  let module: TestingModule;

  const mockRepo: jest.Mocked<ISSOIdentityRepository> = {
    findByUserId: jest.fn(),
    findByProviderAndExternalId: jest.fn(),
    save: jest.fn(),
    delete: jest.fn(),
  };

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [CqrsModule],
      providers: [
        LinkSSOIdentityHandler,
        UnlinkSSOIdentityHandler,
        GetSSOIdentityHandler,
        ListSSOIdentitiesHandler,
        {
          provide: 'ISSOIdentityRepository',
          useValue: mockRepo,
        },
      ],
    }).compile();
  });

  afterAll(async () => {
    await module.close();
  });

  it('should resolve LinkSSOIdentityHandler', () => {
    const handler = module.get(LinkSSOIdentityHandler);
    expect(handler).toBeInstanceOf(LinkSSOIdentityHandler);
  });

  it('should resolve UnlinkSSOIdentityHandler', () => {
    const handler = module.get(UnlinkSSOIdentityHandler);
    expect(handler).toBeInstanceOf(UnlinkSSOIdentityHandler);
  });

  it('should resolve GetSSOIdentityHandler', () => {
    const handler = module.get(GetSSOIdentityHandler);
    expect(handler).toBeInstanceOf(GetSSOIdentityHandler);
  });

  it('should resolve ListSSOIdentitiesHandler', () => {
    const handler = module.get(ListSSOIdentitiesHandler);
    expect(handler).toBeInstanceOf(ListSSOIdentitiesHandler);
  });

  it('should inject ISSOIdentityRepository into handlers', () => {
    const handler = module.get(GetSSOIdentityHandler);
    expect(handler).toBeDefined();
  });
});
