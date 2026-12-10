/**
 * Unit tests for SsoService
 *
 * Covers: provider CRUD, initiateAuth(), handleCallback(), connection management.
 * All TypeORM repositories, JwtService, OAuth2ProviderFactory, and ConfigService
 * are mocked — no real DB or HTTP calls.
 */

import {
  BadRequestException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { SsoService } from '../sso.service';
import { SsoProviderEntity } from '../infrastructure/entities/SsoProvider.entity';
import { SsoConnectionEntity } from '../infrastructure/entities/SsoConnection.entity';
import { SsoProviderType } from '../interfaces';
import { OAuth2ProviderFactory } from '../providers/oauth2.provider';
import { CreateSsoProviderDto, UpdateSsoProviderDto } from '../dto';

// Import IAM entities
import { UserEntity } from '../../iam/infrastructure/persistence/entities/User.entity';
import { UserRoleEntity } from '../../iam/infrastructure/persistence/entities/UserRole.entity';

// ─── Fixtures ────────────────────────────────────────────────────────────────

const ORG_ID = 'org-sso-001';
const PROVIDER_ID = 'provider-uuid-001';
const USER_ID = 'user-uuid-001';
const CONNECTION_ID = 'conn-uuid-001';

function makeProviderEntity(overrides: Partial<SsoProviderEntity> = {}): SsoProviderEntity {
  return {
    id: PROVIDER_ID,
    organizationId: ORG_ID,
    name: 'Google OAuth',
    providerType: SsoProviderType.OAUTH2,
    providerName: 'google',
    enabled: true,
    clientId: 'client-id-12345678',
    clientSecret: 'secret-value',
    authorizationUrl: null,
    tokenUrl: null,
    userInfoUrl: null,
    scopes: ['openid', 'email', 'profile'],
    entityId: null,
    ssoUrl: null,
    sloUrl: null,
    certificate: null,
    privateKey: null,
    signatureAlgorithm: null,
    callbackUrl: 'http://localhost:3000/api/sso/callback/google',
    allowedDomains: [],
    autoCreateUsers: false,
    defaultRoleId: null,
    attributeMapping: null,
    metadata: null,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
    ...overrides,
  };
}

function makeUserEntity(overrides: Partial<UserEntity> = {}): UserEntity {
  return {
    id: USER_ID,
    email: 'user@example.com',
    firstName: 'Alice',
    lastName: 'Smith',
    password: 'hashed-password',
    isActive: true,
    emailVerified: true,
    email_verified_at: new Date(),
    organization_id: ORG_ID,
    tenant_id: 'tenant-001',
    avatar: null,
    locale: 'en',
    deletedAt: null,
    ...overrides,
  } as unknown as UserEntity;
}

function makeConnectionEntity(overrides: Partial<SsoConnectionEntity> = {}): SsoConnectionEntity {
  return {
    id: CONNECTION_ID,
    userId: USER_ID,
    providerId: PROVIDER_ID,
    providerType: 'oauth2',
    providerName: 'google',
    externalId: 'google-ext-001',
    email: 'user@example.com',
    displayName: 'Alice Smith',
    accessToken: null,
    refreshToken: null,
    tokenExpiresAt: null,
    lastLoginAt: new Date(),
    metadata: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

// ─── Mock factories ───────────────────────────────────────────────────────────

function buildMockProviderRepo() {
  return {
    findOne: jest.fn(),
    find: jest.fn().mockResolvedValue([]),
    create: jest.fn((data: Partial<SsoProviderEntity>) => data as SsoProviderEntity),
    save: jest.fn().mockResolvedValue(makeProviderEntity()),
    remove: jest.fn().mockResolvedValue(undefined),
    delete: jest.fn().mockResolvedValue({ affected: 1 }),
  };
}

function buildMockConnectionRepo() {
  return {
    findOne: jest.fn().mockResolvedValue(null),
    find: jest.fn().mockResolvedValue([]),
    count: jest.fn().mockResolvedValue(2),
    create: jest.fn((data: Partial<SsoConnectionEntity>) => data as SsoConnectionEntity),
    save: jest.fn().mockResolvedValue(makeConnectionEntity()),
    remove: jest.fn().mockResolvedValue(undefined),
    delete: jest.fn().mockResolvedValue({ affected: 1 }),
  };
}

function buildMockUserRepo() {
  return {
    findOne: jest.fn().mockResolvedValue(null),
    create: jest.fn((data: Partial<UserEntity>) => data as UserEntity),
    save: jest.fn().mockResolvedValue(makeUserEntity()),
  };
}

function buildMockUserRoleRepo() {
  return {
    findOne: jest.fn().mockResolvedValue(null),
    create: jest.fn((data: Partial<UserRoleEntity>) => data as UserRoleEntity),
    save: jest.fn().mockResolvedValue({}),
  };
}

function buildMockOauth2Factory(mockProvider?: ReturnType<typeof buildMockSsoProvider>) {
  const provider = mockProvider ?? buildMockSsoProvider();
  return { create: jest.fn().mockReturnValue(provider) };
}

function buildMockSsoProvider() {
  return {
    getType: jest.fn().mockReturnValue(SsoProviderType.OAUTH2),
    getName: jest.fn().mockReturnValue('google'),
    getAuthorizationUrl: jest.fn().mockResolvedValue('https://accounts.google.com/auth?state=abc'),
    handleCallback: jest.fn().mockResolvedValue({
      success: true,
      user: {
        providerId: PROVIDER_ID,
        providerType: SsoProviderType.OAUTH2,
        providerName: 'google',
        externalId: 'google-ext-001',
        email: 'user@example.com',
        emailVerified: true,
        firstName: 'Alice',
        lastName: 'Smith',
        displayName: 'Alice Smith',
      },
    }),
    getUserProfile: jest.fn(),
  };
}

function buildSsoService(
  providerRepo = buildMockProviderRepo(),
  connectionRepo = buildMockConnectionRepo(),
  userRepo = buildMockUserRepo(),
  userRoleRepo = buildMockUserRoleRepo(),
  oauth2Factory = buildMockOauth2Factory(),
) {
  const jwtService = { sign: jest.fn().mockReturnValue('mock-jwt-token') } as unknown as JwtService;
  const configService = { get: jest.fn().mockReturnValue('http://localhost:3000') } as unknown as ConfigService;
  return {
    service: new SsoService(
      providerRepo as unknown as Repository<SsoProviderEntity>,
      connectionRepo as unknown as Repository<SsoConnectionEntity>,
      userRepo as unknown as Repository<UserEntity>,
      userRoleRepo as unknown as Repository<UserRoleEntity>,
      oauth2Factory as unknown as OAuth2ProviderFactory,
      jwtService,
      configService,
      // default roles are provisioned only when they are ordinary system roles
      { findOne: jest.fn().mockResolvedValue({ name: 'Viewer', is_system: true }) } as any,
    ),
    providerRepo,
    connectionRepo,
    userRepo,
    userRoleRepo,
    oauth2Factory,
    jwtService,
  };
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('SsoService', () => {
  // ── createProvider ────────────────────────────────────────────────────────

  describe('createProvider()', () => {
    it('creates and returns a new SSO provider', async () => {
      // Arrange
      const { service, providerRepo } = buildSsoService();
      providerRepo.findOne.mockResolvedValue(null);
      const dto: CreateSsoProviderDto = {
        name: 'Google OAuth',
        providerType: SsoProviderType.OAUTH2,
        providerName: 'google',
        clientId: 'cid-123',
        clientSecret: 'csec-123',
        autoCreateUsers: true,
      };

      // Act
      const result = await service.createProvider(ORG_ID, dto);

      // Assert
      expect(providerRepo.findOne).toHaveBeenCalledWith({
        where: { organizationId: ORG_ID, providerName: 'google' },
      });
      expect(providerRepo.create).toHaveBeenCalled();
      expect(providerRepo.save).toHaveBeenCalled();
      expect(result.organizationId).toBe(ORG_ID);
    });

    it('throws BadRequestException when a provider with the same name already exists', async () => {
      // Arrange
      const { service, providerRepo } = buildSsoService();
      providerRepo.findOne.mockResolvedValue(makeProviderEntity());
      const dto: CreateSsoProviderDto = {
        name: 'Google OAuth',
        providerType: SsoProviderType.OAUTH2,
        providerName: 'google',
      };

      // Act & Assert
      await expect(service.createProvider(ORG_ID, dto)).rejects.toThrow(BadRequestException);
    });

    it('masks the clientId in the response (first 8 chars + ...)', async () => {
      // Arrange
      const { service, providerRepo } = buildSsoService();
      providerRepo.findOne.mockResolvedValueOnce(null);
      const saved = makeProviderEntity({ clientId: 'client-id-full-secret' });
      providerRepo.save.mockResolvedValue(saved);
      const dto: CreateSsoProviderDto = {
        name: 'Google OAuth',
        providerType: SsoProviderType.OAUTH2,
        providerName: 'google',
        clientId: 'client-id-full-secret',
      };

      // Act
      const result = await service.createProvider(ORG_ID, dto);

      // Assert — clientId is masked
      expect(result.clientId).toMatch(/^.{8}\.\.\.$/);
    });
  });

  // ── updateProvider ────────────────────────────────────────────────────────

  describe('updateProvider()', () => {
    it('updates and returns the updated provider response', async () => {
      // Arrange
      const { service, providerRepo } = buildSsoService();
      const existing = makeProviderEntity({ enabled: false });
      providerRepo.findOne.mockResolvedValue(existing);
      const updated = makeProviderEntity({ enabled: true });
      providerRepo.save.mockResolvedValue(updated);
      const dto: UpdateSsoProviderDto = { enabled: true };

      // Act
      const result = await service.updateProvider(ORG_ID, PROVIDER_ID, dto);

      // Assert
      expect(providerRepo.findOne).toHaveBeenCalledWith({
        where: { id: PROVIDER_ID, organizationId: ORG_ID },
      });
      expect(providerRepo.save).toHaveBeenCalled();
      expect(result.enabled).toBe(true);
    });

    it('throws NotFoundException when provider is not found', async () => {
      // Arrange
      const { service, providerRepo } = buildSsoService();
      providerRepo.findOne.mockResolvedValue(null);

      // Act & Assert
      await expect(service.updateProvider(ORG_ID, 'missing-id', {})).rejects.toThrow(NotFoundException);
    });
  });

  // ── deleteProvider ────────────────────────────────────────────────────────

  describe('deleteProvider()', () => {
    it('deletes connections and removes the provider', async () => {
      // Arrange
      const { service, providerRepo, connectionRepo } = buildSsoService();
      providerRepo.findOne.mockResolvedValue(makeProviderEntity());

      // Act
      await service.deleteProvider(ORG_ID, PROVIDER_ID);

      // Assert
      expect(connectionRepo.delete).toHaveBeenCalledWith({ providerId: PROVIDER_ID });
      expect(providerRepo.remove).toHaveBeenCalled();
    });

    it('throws NotFoundException when provider to delete is not found', async () => {
      // Arrange
      const { service, providerRepo } = buildSsoService();
      providerRepo.findOne.mockResolvedValue(null);

      // Act & Assert
      await expect(service.deleteProvider(ORG_ID, 'missing')).rejects.toThrow(NotFoundException);
    });
  });

  // ── getProvider ───────────────────────────────────────────────────────────

  describe('getProvider()', () => {
    it('returns the provider response DTO', async () => {
      // Arrange
      const { service, providerRepo } = buildSsoService();
      providerRepo.findOne.mockResolvedValue(makeProviderEntity());

      // Act
      const result = await service.getProvider(ORG_ID, PROVIDER_ID);

      // Assert
      expect(result.id).toBe(PROVIDER_ID);
      expect(result.providerName).toBe('google');
    });

    it('throws NotFoundException for an unknown provider ID', async () => {
      // Arrange
      const { service, providerRepo } = buildSsoService();
      providerRepo.findOne.mockResolvedValue(null);

      // Act & Assert
      await expect(service.getProvider(ORG_ID, 'unknown')).rejects.toThrow(NotFoundException);
    });
  });

  // ── listProviders ─────────────────────────────────────────────────────────

  describe('listProviders()', () => {
    it('returns all providers for the organization', async () => {
      // Arrange
      const { service, providerRepo } = buildSsoService();
      const providers = [makeProviderEntity(), makeProviderEntity({ id: 'p2', providerName: 'github' })];
      providerRepo.find.mockResolvedValue(providers);

      // Act
      const result = await service.listProviders(ORG_ID);

      // Assert
      expect(providerRepo.find).toHaveBeenCalledWith({
        where: { organizationId: ORG_ID },
        order: { createdAt: 'DESC' },
      });
      expect(result).toHaveLength(2);
    });
  });

  // ── listEnabledProviders ──────────────────────────────────────────────────

  describe('listEnabledProviders()', () => {
    it('queries only enabled providers ordered by name', async () => {
      // Arrange
      const { service, providerRepo } = buildSsoService();
      providerRepo.find.mockResolvedValue([makeProviderEntity()]);

      // Act
      const result = await service.listEnabledProviders(ORG_ID);

      // Assert
      expect(providerRepo.find).toHaveBeenCalledWith({
        where: { organizationId: ORG_ID, enabled: true },
        order: { name: 'ASC' },
      });
      expect(result).toHaveLength(1);
    });
  });

  // ── initiateAuth ──────────────────────────────────────────────────────────

  describe('initiateAuth()', () => {
    it('returns authorizationUrl and state when provider is enabled', async () => {
      // Arrange
      const mockProvider = buildMockSsoProvider();
      const { service, providerRepo } = buildSsoService(
        buildMockProviderRepo(),
        buildMockConnectionRepo(),
        buildMockUserRepo(),
        buildMockUserRoleRepo(),
        buildMockOauth2Factory(mockProvider),
      );
      providerRepo.findOne.mockResolvedValue(makeProviderEntity({ enabled: true }));

      // Act
      const result = await service.initiateAuth(ORG_ID, PROVIDER_ID);

      // Assert
      expect(result.authorizationUrl).toBe('https://accounts.google.com/auth?state=abc');
      expect(result.state).toBeDefined();
      expect(typeof result.state).toBe('string');
    });

    it('throws BadRequestException when the provider is disabled', async () => {
      // Arrange
      const { service, providerRepo } = buildSsoService();
      providerRepo.findOne.mockResolvedValue(makeProviderEntity({ enabled: false }));

      // Act & Assert
      await expect(service.initiateAuth(ORG_ID, PROVIDER_ID)).rejects.toThrow(BadRequestException);
    });

    it('finds provider by ID only when organizationId is undefined (public flow)', async () => {
      // Arrange
      const mockProvider = buildMockSsoProvider();
      const { service, providerRepo } = buildSsoService(
        buildMockProviderRepo(),
        buildMockConnectionRepo(),
        buildMockUserRepo(),
        buildMockUserRoleRepo(),
        buildMockOauth2Factory(mockProvider),
      );
      providerRepo.findOne.mockResolvedValue(makeProviderEntity({ enabled: true }));

      // Act
      const result = await service.initiateAuth(undefined, PROVIDER_ID);

      // Assert
      expect(result.authorizationUrl).toBeDefined();
    });

    it('throws NotFoundException when provider does not exist for the organization', async () => {
      // Arrange
      const { service, providerRepo } = buildSsoService();
      providerRepo.findOne.mockResolvedValue(null);

      // Act & Assert
      await expect(service.initiateAuth(ORG_ID, 'missing-id')).rejects.toThrow(NotFoundException);
    });

    it('throws BadRequestException for unsupported provider type (SAML)', async () => {
      // Arrange
      const { service, providerRepo } = buildSsoService();
      providerRepo.findOne.mockResolvedValue(makeProviderEntity({ providerType: 'saml', enabled: true }));

      // Act & Assert
      await expect(service.initiateAuth(ORG_ID, PROVIDER_ID)).rejects.toThrow(BadRequestException);
    });
  });

  // ── handleCallback ────────────────────────────────────────────────────────

  describe('handleCallback()', () => {
    it('throws UnauthorizedException for an unknown state token', async () => {
      // Arrange
      const { service } = buildSsoService();

      // Act & Assert
      await expect(service.handleCallback('code-123', 'unknown-state')).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('throws UnauthorizedException when the auth session has expired (> 10 minutes)', async () => {
      // Arrange
      const mockProvider = buildMockSsoProvider();
      const { service, providerRepo } = buildSsoService(
        buildMockProviderRepo(),
        buildMockConnectionRepo(),
        buildMockUserRepo(),
        buildMockUserRoleRepo(),
        buildMockOauth2Factory(mockProvider),
      );
      providerRepo.findOne.mockResolvedValue(makeProviderEntity({ enabled: true }));

      const { state } = await service.initiateAuth(ORG_ID, PROVIDER_ID);

      // Advance time beyond 10-minute expiry
      const nowSpy = jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 11 * 60 * 1000);

      // Act & Assert
      await expect(service.handleCallback('code-123', state)).rejects.toThrow(UnauthorizedException);

      nowSpy.mockRestore();
    });

    it('throws NotFoundException when provider in pending auth no longer exists', async () => {
      // Arrange
      const mockProvider = buildMockSsoProvider();
      const { service, providerRepo } = buildSsoService(
        buildMockProviderRepo(),
        buildMockConnectionRepo(),
        buildMockUserRepo(),
        buildMockUserRoleRepo(),
        buildMockOauth2Factory(mockProvider),
      );
      providerRepo.findOne
        .mockResolvedValueOnce(makeProviderEntity({ enabled: true })) // for initiateAuth
        .mockResolvedValueOnce(null); // for handleCallback

      const { state } = await service.initiateAuth(ORG_ID, PROVIDER_ID);

      // Act & Assert
      await expect(service.handleCallback('code-123', state)).rejects.toThrow(NotFoundException);
    });

    it('throws UnauthorizedException when OAuth2 provider returns a failure', async () => {
      // Arrange
      const mockProvider = buildMockSsoProvider();
      mockProvider.handleCallback.mockResolvedValue({ success: false, error: 'token expired' });

      const { service, providerRepo } = buildSsoService(
        buildMockProviderRepo(),
        buildMockConnectionRepo(),
        buildMockUserRepo(),
        buildMockUserRoleRepo(),
        buildMockOauth2Factory(mockProvider),
      );
      providerRepo.findOne
        .mockResolvedValueOnce(makeProviderEntity({ enabled: true }))
        .mockResolvedValueOnce(makeProviderEntity());

      const { state } = await service.initiateAuth(ORG_ID, PROVIDER_ID);
      await expect(service.handleCallback('code-fail', state)).rejects.toThrow(UnauthorizedException);
    });

    it('throws UnauthorizedException when user email domain is not in allowedDomains', async () => {
      // Arrange
      const mockProvider = buildMockSsoProvider();
      const { service, providerRepo } = buildSsoService(
        buildMockProviderRepo(),
        buildMockConnectionRepo(),
        buildMockUserRepo(),
        buildMockUserRoleRepo(),
        buildMockOauth2Factory(mockProvider),
      );
      const restrictedProvider = makeProviderEntity({
        enabled: true,
        allowedDomains: ['company.com'],
      });
      providerRepo.findOne
        .mockResolvedValueOnce(restrictedProvider)
        .mockResolvedValueOnce(restrictedProvider);

      const { state } = await service.initiateAuth(ORG_ID, PROVIDER_ID);
      await expect(service.handleCallback('code-ext', state)).rejects.toThrow(UnauthorizedException);
    });

    it('throws UnauthorizedException when user not found and autoCreateUsers is false', async () => {
      // Arrange
      const mockProvider = buildMockSsoProvider();
      const connectionRepo = buildMockConnectionRepo();
      const userRepo = buildMockUserRepo();
      userRepo.findOne.mockResolvedValue(null);

      const { service, providerRepo } = buildSsoService(
        buildMockProviderRepo(),
        connectionRepo,
        userRepo,
        buildMockUserRoleRepo(),
        buildMockOauth2Factory(mockProvider),
      );
      const noAutoCreate = makeProviderEntity({ enabled: true, autoCreateUsers: false });
      providerRepo.findOne
        .mockResolvedValueOnce(noAutoCreate)
        .mockResolvedValueOnce(noAutoCreate);

      const { state } = await service.initiateAuth(ORG_ID, PROVIDER_ID);
      await expect(service.handleCallback('code-new', state)).rejects.toThrow(UnauthorizedException);
    });

    it('returns tokens and user info for an existing user', async () => {
      // Arrange
      const mockProvider = buildMockSsoProvider();
      const connectionRepo = buildMockConnectionRepo();
      const userRepo = buildMockUserRepo();
      userRepo.findOne.mockResolvedValue(makeUserEntity());

      const { service, providerRepo } = buildSsoService(
        buildMockProviderRepo(),
        connectionRepo,
        userRepo,
        buildMockUserRoleRepo(),
        buildMockOauth2Factory(mockProvider),
      );
      const provider = makeProviderEntity({ enabled: true });
      providerRepo.findOne
        .mockResolvedValueOnce(provider)
        .mockResolvedValueOnce(provider);

      const { state } = await service.initiateAuth(ORG_ID, PROVIDER_ID);
      const result = await service.handleCallback('code-ok', state);

      // Assert
      expect(result.accessToken).toBe('mock-jwt-token');
      expect(result.isNewUser).toBe(false);
      expect(result.user.email).toBe('user@example.com');
    });

    it('creates a new user when autoCreateUsers is true and user does not exist', async () => {
      // Arrange
      const mockProvider = buildMockSsoProvider();
      const connectionRepo = buildMockConnectionRepo();
      const userRepo = buildMockUserRepo();
      userRepo.findOne.mockResolvedValue(null);

      const { service, providerRepo } = buildSsoService(
        buildMockProviderRepo(),
        connectionRepo,
        userRepo,
        buildMockUserRoleRepo(),
        buildMockOauth2Factory(mockProvider),
      );
      const autoCreate = makeProviderEntity({ enabled: true, autoCreateUsers: true });
      providerRepo.findOne
        .mockResolvedValueOnce(autoCreate)
        .mockResolvedValueOnce(autoCreate);

      const { state } = await service.initiateAuth(ORG_ID, PROVIDER_ID);
      const result = await service.handleCallback('code-new-user', state);

      // Assert
      expect(userRepo.save).toHaveBeenCalled();
      expect(result.isNewUser).toBe(true);
    });
  });

  // ── getUserConnections ────────────────────────────────────────────────────

  describe('getUserConnections()', () => {
    it('returns all SSO connections for a user', async () => {
      // Arrange
      const { service, connectionRepo } = buildSsoService();
      connectionRepo.find.mockResolvedValue([makeConnectionEntity()]);

      // Act
      const result = await service.getUserConnections(USER_ID);

      // Assert
      expect(connectionRepo.find).toHaveBeenCalledWith({
        where: { userId: USER_ID },
        order: { createdAt: 'DESC' },
      });
      expect(result).toHaveLength(1);
      expect(result[0].email).toBe('user@example.com');
    });
  });

  // ── unlinkConnection ──────────────────────────────────────────────────────

  describe('unlinkConnection()', () => {
    it('removes the connection when the user has a password and other connections', async () => {
      // Arrange
      const { service, connectionRepo, userRepo } = buildSsoService();
      connectionRepo.findOne.mockResolvedValue(makeConnectionEntity());
      userRepo.findOne.mockResolvedValue(makeUserEntity({ password: 'hash' }));
      connectionRepo.count.mockResolvedValue(2);

      // Act
      await service.unlinkConnection(USER_ID, CONNECTION_ID);

      // Assert
      expect(connectionRepo.remove).toHaveBeenCalled();
    });

    it('throws NotFoundException when connection is not found', async () => {
      // Arrange
      const { service, connectionRepo } = buildSsoService();
      connectionRepo.findOne.mockResolvedValue(null);

      // Act & Assert
      await expect(service.unlinkConnection(USER_ID, 'no-such-connection')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('throws BadRequestException when it would remove the only auth method', async () => {
      // Arrange
      const { service, connectionRepo, userRepo } = buildSsoService();
      connectionRepo.findOne.mockResolvedValue(makeConnectionEntity());
      userRepo.findOne.mockResolvedValue(makeUserEntity({ password: '' }));
      connectionRepo.count.mockResolvedValue(1);

      // Act & Assert
      await expect(service.unlinkConnection(USER_ID, CONNECTION_ID)).rejects.toThrow(
        BadRequestException,
      );
    });
  });
});
