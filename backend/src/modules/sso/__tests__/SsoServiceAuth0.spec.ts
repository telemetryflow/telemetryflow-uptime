/**
 * Auth0-specific unit tests for SsoService
 *
 * Covers behaviours unique to the Auth0 provider: state/nonce generation,
 * Auth0 authorization URL building, OIDC provider dispatch, user creation
 * with emailVerified, autoCreateUsers, and unlinkConnection guard when
 * Auth0 is the sole authentication method.
 *
 * All TypeORM repositories, JwtService, ConfigService, and
 * OAuth2ProviderFactory are mocked — no real DB or HTTP calls.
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
import { SsoProviderType, OAuth2Provider, SsoAuthResult } from '../interfaces';
import { OAuth2ProviderFactory } from '../providers/oauth2.provider';

import { UserEntity } from '../../iam/infrastructure/persistence/entities/User.entity';
import { UserRoleEntity } from '../../iam/infrastructure/persistence/entities/UserRole.entity';

// ─── Constants ───────────────────────────────────────────────────────────────

const ORG_ID = 'org-auth0-tests';
const PROVIDER_ID = 'provider-auth0-001';
const USER_ID = 'user-auth0-001';
const CONNECTION_ID = 'conn-auth0-001';
const AUTH0_DOMAIN = 'dev-telemetryflow.us.auth0.com';
const AUTH0_CLIENT_ID = 'auth0ClientId12345678';
const AUTH0_EXT_ID = 'auth0|abcdef1234567890';
const AUTH0_AUDIENCE = 'https://api.telemetryflow.id';

// ─── Fixtures ────────────────────────────────────────────────────────────────

function makeAuth0ProviderEntity(
  overrides: Partial<SsoProviderEntity> = {},
): SsoProviderEntity {
  return {
    id: PROVIDER_ID,
    organizationId: ORG_ID,
    name: 'Auth0 SSO',
    providerType: SsoProviderType.OAUTH2,
    providerName: OAuth2Provider.AUTH0,
    enabled: true,
    clientId: AUTH0_CLIENT_ID,
    clientSecret: 'auth0-client-secret',
    authorizationUrl: `https://${AUTH0_DOMAIN}/authorize`,
    tokenUrl: `https://${AUTH0_DOMAIN}/oauth/token`,
    userInfoUrl: `https://${AUTH0_DOMAIN}/userinfo`,
    scopes: ['openid', 'email', 'profile', 'offline_access'],
    entityId: null,
    ssoUrl: null,
    sloUrl: null,
    certificate: null,
    privateKey: null,
    signatureAlgorithm: null,
    callbackUrl: 'http://localhost:3000/api/sso/callback/auth0',
    allowedDomains: [],
    autoCreateUsers: false,
    defaultRoleId: null,
    attributeMapping: null,
    metadata: { audience: AUTH0_AUDIENCE },
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
    ...overrides,
  };
}

function makeAuth0UserEntity(overrides: Partial<UserEntity> = {}): UserEntity {
  return {
    id: USER_ID,
    email: 'auth0user@example.com',
    firstName: 'Auth0',
    lastName: 'User',
    password: '',
    isActive: true,
    emailVerified: true,
    email_verified_at: new Date('2026-01-01T00:00:00Z'),
    organization_id: ORG_ID,
    tenant_id: 'tenant-auth0',
    avatar: 'https://cdn.auth0.com/avatars/au.png',
    locale: 'en',
    deletedAt: null,
    ...overrides,
  } as unknown as UserEntity;
}

function makeAuth0ConnectionEntity(
  overrides: Partial<SsoConnectionEntity> = {},
): SsoConnectionEntity {
  return {
    id: CONNECTION_ID,
    userId: USER_ID,
    providerId: PROVIDER_ID,
    providerType: SsoProviderType.OAUTH2,
    providerName: OAuth2Provider.AUTH0,
    externalId: AUTH0_EXT_ID,
    email: 'auth0user@example.com',
    displayName: 'Auth0 User',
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

/** Auth0 profile as returned by OAuth2ProviderService.handleCallback */
function makeAuth0SsoProfile(
  overrides: Partial<{
    externalId: string;
    email: string;
    emailVerified: boolean;
    firstName: string;
    lastName: string;
    displayName: string;
    avatar: string;
    locale: string;
  }> = {},
) {
  return {
    providerId: PROVIDER_ID,
    providerType: SsoProviderType.OAUTH2,
    providerName: OAuth2Provider.AUTH0,
    externalId: AUTH0_EXT_ID,
    email: 'auth0user@example.com',
    emailVerified: true,
    firstName: 'Auth0',
    lastName: 'User',
    displayName: 'Auth0 User',
    avatar: 'https://cdn.auth0.com/avatars/au.png',
    locale: 'en',
    ...overrides,
  };
}

// ─── Mock factories ───────────────────────────────────────────────────────────

function buildMockProviderRepo() {
  return {
    findOne: jest.fn(),
    find: jest.fn().mockResolvedValue([]),
    create: jest.fn(
      (data: Partial<SsoProviderEntity>) => data as SsoProviderEntity,
    ),
    save: jest.fn().mockResolvedValue(makeAuth0ProviderEntity()),
    remove: jest.fn().mockResolvedValue(undefined),
    delete: jest.fn().mockResolvedValue({ affected: 1 }),
  };
}

function buildMockConnectionRepo() {
  return {
    findOne: jest.fn().mockResolvedValue(null),
    find: jest.fn().mockResolvedValue([]),
    count: jest.fn().mockResolvedValue(2),
    create: jest.fn(
      (data: Partial<SsoConnectionEntity>) => data as SsoConnectionEntity,
    ),
    save: jest.fn().mockResolvedValue(makeAuth0ConnectionEntity()),
    remove: jest.fn().mockResolvedValue(undefined),
    delete: jest.fn().mockResolvedValue({ affected: 1 }),
  };
}

function buildMockUserRepo() {
  return {
    findOne: jest.fn().mockResolvedValue(null),
    create: jest.fn((data: Partial<UserEntity>) => data as UserEntity),
    save: jest.fn().mockResolvedValue(makeAuth0UserEntity()),
  };
}

function buildMockUserRoleRepo() {
  return {
    findOne: jest.fn().mockResolvedValue(null),
    create: jest.fn((data: Partial<UserRoleEntity>) => data as UserRoleEntity),
    save: jest.fn().mockResolvedValue({}),
  };
}

function buildMockAuth0SsoProvider(callbackResult?: SsoAuthResult) {
  return {
    getType: jest.fn().mockReturnValue(SsoProviderType.OAUTH2),
    getName: jest.fn().mockReturnValue(OAuth2Provider.AUTH0),
    getAuthorizationUrl: jest
      .fn()
      .mockResolvedValue(
        `https://${AUTH0_DOMAIN}/authorize?client_id=${AUTH0_CLIENT_ID}&state=PLACEHOLDER`,
      ),
    handleCallback: jest.fn().mockResolvedValue(
      callbackResult ?? {
        success: true,
        user: makeAuth0SsoProfile(),
      },
    ),
    getUserProfile: jest.fn().mockResolvedValue(makeAuth0SsoProfile()),
  };
}

function buildMockOauth2Factory(
  mockSsoProvider = buildMockAuth0SsoProvider(),
) {
  return { create: jest.fn().mockReturnValue(mockSsoProvider) };
}

function buildSsoService(
  providerRepo = buildMockProviderRepo(),
  connectionRepo = buildMockConnectionRepo(),
  userRepo = buildMockUserRepo(),
  userRoleRepo = buildMockUserRoleRepo(),
  oauth2Factory = buildMockOauth2Factory(),
) {
  const jwtService = {
    sign: jest.fn().mockReturnValue('mock-jwt-token'),
  } as unknown as JwtService;

  const configService = {
    get: jest.fn().mockReturnValue('http://localhost:3000'),
  } as unknown as ConfigService;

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

describe('SsoService — Auth0 specific', () => {
  // ── initiateAuth — state + nonce ──────────────────────────────────────────

  describe('initiateAuth() with auth0 provider', () => {
    it('generates a hex state token of correct length (64 chars)', async () => {
      // Arrange
      const mockProvider = buildMockAuth0SsoProvider();
      const { service, providerRepo } = buildSsoService(
        buildMockProviderRepo(),
        buildMockConnectionRepo(),
        buildMockUserRepo(),
        buildMockUserRoleRepo(),
        buildMockOauth2Factory(mockProvider),
      );
      providerRepo.findOne.mockResolvedValue(makeAuth0ProviderEntity());

      // Act
      const result = await service.initiateAuth(ORG_ID, PROVIDER_ID);

      // Assert — state is 32 random bytes encoded as 64 lowercase hex chars
      expect(result.state).toMatch(/^[0-9a-f]{64}$/);
    });

    it('passes both state and nonce to getAuthorizationUrl', async () => {
      // Arrange
      const mockProvider = buildMockAuth0SsoProvider();
      const { service, providerRepo } = buildSsoService(
        buildMockProviderRepo(),
        buildMockConnectionRepo(),
        buildMockUserRepo(),
        buildMockUserRoleRepo(),
        buildMockOauth2Factory(mockProvider),
      );
      providerRepo.findOne.mockResolvedValue(makeAuth0ProviderEntity());

      // Act
      const { state } = await service.initiateAuth(ORG_ID, PROVIDER_ID);

      // Assert — getAuthorizationUrl receives the generated state AND a nonce
      expect(mockProvider.getAuthorizationUrl).toHaveBeenCalledTimes(1);
      const [calledState, calledNonce] =
        mockProvider.getAuthorizationUrl.mock.calls[0];
      expect(calledState).toBe(state);
      // Nonce is 16 random bytes → 32 hex chars
      expect(calledNonce).toMatch(/^[0-9a-f]{32}$/);
    });

    it('generates a unique state on every call (no collision across two invocations)', async () => {
      // Arrange
      const mockProvider = buildMockAuth0SsoProvider();
      const { service, providerRepo } = buildSsoService(
        buildMockProviderRepo(),
        buildMockConnectionRepo(),
        buildMockUserRepo(),
        buildMockUserRoleRepo(),
        buildMockOauth2Factory(mockProvider),
      );
      providerRepo.findOne.mockResolvedValue(makeAuth0ProviderEntity());

      // Act
      const first = await service.initiateAuth(ORG_ID, PROVIDER_ID);
      const second = await service.initiateAuth(ORG_ID, PROVIDER_ID);

      // Assert
      expect(first.state).not.toBe(second.state);
    });

    it('returns an authorizationUrl produced by the Auth0-specific provider', async () => {
      // Arrange
      const expectedUrl = `https://${AUTH0_DOMAIN}/authorize?client_id=${AUTH0_CLIENT_ID}&scope=openid+email+profile&state=abc123`;
      const mockProvider = buildMockAuth0SsoProvider();
      mockProvider.getAuthorizationUrl.mockResolvedValue(expectedUrl);
      const { service, providerRepo } = buildSsoService(
        buildMockProviderRepo(),
        buildMockConnectionRepo(),
        buildMockUserRepo(),
        buildMockUserRoleRepo(),
        buildMockOauth2Factory(mockProvider),
      );
      providerRepo.findOne.mockResolvedValue(makeAuth0ProviderEntity());

      // Act
      const result = await service.initiateAuth(ORG_ID, PROVIDER_ID);

      // Assert
      expect(result.authorizationUrl).toBe(expectedUrl);
    });

    it('delegates to OAuth2ProviderFactory for auth0 providerName', async () => {
      // Arrange
      const mockProvider = buildMockAuth0SsoProvider();
      const { service, providerRepo, oauth2Factory } = buildSsoService(
        buildMockProviderRepo(),
        buildMockConnectionRepo(),
        buildMockUserRepo(),
        buildMockUserRoleRepo(),
        buildMockOauth2Factory(mockProvider),
      );
      providerRepo.findOne.mockResolvedValue(makeAuth0ProviderEntity());

      // Act
      await service.initiateAuth(ORG_ID, PROVIDER_ID);

      // Assert — factory.create must be called with the provider config
      expect(oauth2Factory.create).toHaveBeenCalledTimes(1);
      const [config] = oauth2Factory.create.mock.calls[0];
      expect(config.providerName).toBe(OAuth2Provider.AUTH0);
    });
  });

  // ── initiateAuth — OIDC type → OAuth2ProviderService ─────────────────────

  describe('createSsoProvider() for OIDC type', () => {
    it('dispatches OIDC provider type to OAuth2ProviderFactory', async () => {
      // Arrange
      const oidcProvider = makeAuth0ProviderEntity({
        providerType: SsoProviderType.OIDC,
      });
      const mockProvider = buildMockAuth0SsoProvider();
      const { service, providerRepo, oauth2Factory } = buildSsoService(
        buildMockProviderRepo(),
        buildMockConnectionRepo(),
        buildMockUserRepo(),
        buildMockUserRoleRepo(),
        buildMockOauth2Factory(mockProvider),
      );
      providerRepo.findOne.mockResolvedValue(oidcProvider);

      // Act — initiateAuth triggers createSsoProvider internally
      await service.initiateAuth(ORG_ID, PROVIDER_ID);

      // Assert — OIDC falls through to the OAuth2 factory branch
      expect(oauth2Factory.create).toHaveBeenCalledTimes(1);
      const [config] = oauth2Factory.create.mock.calls[0];
      expect(config.providerType).toBe(SsoProviderType.OIDC);
    });

    it('throws BadRequestException for SAML (not routed through OAuth2 factory)', async () => {
      // Arrange
      const samlProvider = makeAuth0ProviderEntity({
        providerType: SsoProviderType.SAML,
        providerName: 'saml-corp',
      });
      const { service, providerRepo } = buildSsoService();
      providerRepo.findOne.mockResolvedValue(samlProvider);

      // Act & Assert
      await expect(service.initiateAuth(ORG_ID, PROVIDER_ID)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  // ── handleCallback — auth0 code exchange ─────────────────────────────────

  describe('handleCallback() with auth0 provider', () => {
    async function initiateAndGetState(
      service: SsoService,
      providerRepo: ReturnType<typeof buildMockProviderRepo>,
      providerEntity: SsoProviderEntity,
    ): Promise<string> {
      providerRepo.findOne.mockResolvedValueOnce(providerEntity);
      const { state } = await service.initiateAuth(ORG_ID, PROVIDER_ID);
      return state;
    }

    it('returns tokens and user info for an existing auth0 user', async () => {
      // Arrange
      const mockProvider = buildMockAuth0SsoProvider();
      const userRepo = buildMockUserRepo();
      userRepo.findOne.mockResolvedValue(makeAuth0UserEntity());
      const { service, providerRepo } = buildSsoService(
        buildMockProviderRepo(),
        buildMockConnectionRepo(),
        userRepo,
        buildMockUserRoleRepo(),
        buildMockOauth2Factory(mockProvider),
      );
      const entity = makeAuth0ProviderEntity();
      const state = await initiateAndGetState(service, providerRepo, entity);
      providerRepo.findOne.mockResolvedValueOnce(entity);

      // Act
      const result = await service.handleCallback('auth0-code-ok', state);

      // Assert
      expect(result.accessToken).toBe('mock-jwt-token');
      expect(result.isNewUser).toBe(false);
      expect(result.user.email).toBe('auth0user@example.com');
    });

    it('calls the OAuth2 provider handleCallback with the auth code and state', async () => {
      // Arrange
      const mockProvider = buildMockAuth0SsoProvider();
      const userRepo = buildMockUserRepo();
      userRepo.findOne.mockResolvedValue(makeAuth0UserEntity());
      const { service, providerRepo } = buildSsoService(
        buildMockProviderRepo(),
        buildMockConnectionRepo(),
        userRepo,
        buildMockUserRoleRepo(),
        buildMockOauth2Factory(mockProvider),
      );
      const entity = makeAuth0ProviderEntity();
      const state = await initiateAndGetState(service, providerRepo, entity);
      providerRepo.findOne.mockResolvedValueOnce(entity);

      // Act
      await service.handleCallback('auth0-exchange-code', state);

      // Assert — provider.handleCallback must receive the code + state
      expect(mockProvider.handleCallback).toHaveBeenCalledWith(
        'auth0-exchange-code',
        state,
      );
    });

    it('throws UnauthorizedException when auth0 provider reports callback failure', async () => {
      // Arrange
      const failingProvider = buildMockAuth0SsoProvider({
        success: false,
        error: 'access_denied',
      });
      const { service, providerRepo } = buildSsoService(
        buildMockProviderRepo(),
        buildMockConnectionRepo(),
        buildMockUserRepo(),
        buildMockUserRoleRepo(),
        buildMockOauth2Factory(failingProvider),
      );
      const entity = makeAuth0ProviderEntity();
      const state = await initiateAndGetState(service, providerRepo, entity);
      providerRepo.findOne.mockResolvedValueOnce(entity);

      // Act & Assert
      await expect(
        service.handleCallback('bad-auth0-code', state),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('throws UnauthorizedException when state has expired (> 10 minutes)', async () => {
      // Arrange
      const mockProvider = buildMockAuth0SsoProvider();
      const { service, providerRepo } = buildSsoService(
        buildMockProviderRepo(),
        buildMockConnectionRepo(),
        buildMockUserRepo(),
        buildMockUserRoleRepo(),
        buildMockOauth2Factory(mockProvider),
      );
      const entity = makeAuth0ProviderEntity();
      const state = await initiateAndGetState(service, providerRepo, entity);

      // Advance clock past 10-minute expiry
      const nowSpy = jest
        .spyOn(Date, 'now')
        .mockReturnValue(Date.now() + 11 * 60 * 1000);

      // Act & Assert
      await expect(
        service.handleCallback('auth0-code', state),
      ).rejects.toThrow(UnauthorizedException);

      nowSpy.mockRestore();
    });

    it('throws NotFoundException when auth0 provider is deleted between initiate and callback', async () => {
      // Arrange
      const mockProvider = buildMockAuth0SsoProvider();
      const { service, providerRepo } = buildSsoService(
        buildMockProviderRepo(),
        buildMockConnectionRepo(),
        buildMockUserRepo(),
        buildMockUserRoleRepo(),
        buildMockOauth2Factory(mockProvider),
      );
      const entity = makeAuth0ProviderEntity();
      const state = await initiateAndGetState(service, providerRepo, entity);

      // Provider no longer exists at callback time
      providerRepo.findOne.mockResolvedValueOnce(null);

      // Act & Assert
      await expect(
        service.handleCallback('auth0-code', state),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ── findOrCreateUser — auth0 profile with emailVerified ──────────────────

  describe('findOrCreateUser() with auth0 profile', () => {
    async function runCallbackWithProfile(
      overrides: Partial<ReturnType<typeof makeAuth0SsoProfile>> = {},
      providerOverrides: Partial<SsoProviderEntity> = {},
    ) {
      const profile = makeAuth0SsoProfile(overrides);
      const mockProvider = buildMockAuth0SsoProvider({ success: true, user: profile });
      const userRepo = buildMockUserRepo();
      // No existing user, so findOrCreate path triggers
      userRepo.findOne.mockResolvedValue(null);

      const { service, providerRepo, userRepo: repo } = buildSsoService(
        buildMockProviderRepo(),
        buildMockConnectionRepo(),
        userRepo,
        buildMockUserRoleRepo(),
        buildMockOauth2Factory(mockProvider),
      );
      const entity = makeAuth0ProviderEntity({
        autoCreateUsers: true,
        ...providerOverrides,
      });
      providerRepo.findOne.mockResolvedValueOnce(entity);
      const { state } = await service.initiateAuth(ORG_ID, PROVIDER_ID);
      providerRepo.findOne.mockResolvedValueOnce(entity);

      await service.handleCallback('auth0-code', state);
      return { userRepo: repo };
    }

    it('saves new user with emailVerified=true when auth0 profile is verified', async () => {
      // Arrange + Act
      const { userRepo } = await runCallbackWithProfile({ emailVerified: true });

      // Assert — userRepository.create receives emailVerified=true
      expect(userRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ emailVerified: true }),
      );
    });

    it('creates no account when the auth0 profile is unverified', async () => {
      // Arrange + Act + Assert
      await expect(
        runCallbackWithProfile({ emailVerified: false }),
      ).rejects.toThrow('did not confirm this email');
    });

    it('sets email_verified_at to a Date when emailVerified is true', async () => {
      // Arrange + Act
      const { userRepo } = await runCallbackWithProfile({ emailVerified: true });

      // Assert — email_verified_at is a Date, not undefined/null
      const [createArg] = userRepo.create.mock.calls[0];
      expect(createArg.email_verified_at).toBeInstanceOf(Date);
    });

    it('maps auth0 firstName and lastName to the new user record', async () => {
      // Arrange + Act
      const { userRepo } = await runCallbackWithProfile({
        firstName: 'Josephine',
        lastName: 'Doe',
      });

      // Assert
      expect(userRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ firstName: 'Josephine', lastName: 'Doe' }),
      );
    });

    it('stores the organization_id from the provider on the created user', async () => {
      // Arrange + Act
      const { userRepo } = await runCallbackWithProfile();

      // Assert
      expect(userRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ organization_id: ORG_ID }),
      );
    });
  });

  // ── findOrCreateUser — autoCreateUsers ───────────────────────────────────

  describe('findOrCreateUser() — autoCreateUsers behaviour', () => {
    it('creates the user and returns isNewUser=true when autoCreateUsers=true and user absent', async () => {
      // Arrange
      const mockProvider = buildMockAuth0SsoProvider();
      const userRepo = buildMockUserRepo();
      userRepo.findOne.mockResolvedValue(null);

      const { service, providerRepo } = buildSsoService(
        buildMockProviderRepo(),
        buildMockConnectionRepo(),
        userRepo,
        buildMockUserRoleRepo(),
        buildMockOauth2Factory(mockProvider),
      );
      const entity = makeAuth0ProviderEntity({ autoCreateUsers: true });
      providerRepo.findOne.mockResolvedValueOnce(entity);
      const { state } = await service.initiateAuth(ORG_ID, PROVIDER_ID);
      providerRepo.findOne.mockResolvedValueOnce(entity);

      // Act
      const result = await service.handleCallback('auth0-new-user', state);

      // Assert
      expect(userRepo.save).toHaveBeenCalled();
      expect(result.isNewUser).toBe(true);
    });

    it('returns isNewUser=false and skips userRepo.save for an existing auth0 user', async () => {
      // Arrange
      const mockProvider = buildMockAuth0SsoProvider();
      const userRepo = buildMockUserRepo();
      userRepo.findOne.mockResolvedValue(makeAuth0UserEntity());

      const { service, providerRepo } = buildSsoService(
        buildMockProviderRepo(),
        buildMockConnectionRepo(),
        userRepo,
        buildMockUserRoleRepo(),
        buildMockOauth2Factory(mockProvider),
      );
      const entity = makeAuth0ProviderEntity({ autoCreateUsers: false });
      providerRepo.findOne.mockResolvedValueOnce(entity);
      const { state } = await service.initiateAuth(ORG_ID, PROVIDER_ID);
      providerRepo.findOne.mockResolvedValueOnce(entity);

      // Act
      const result = await service.handleCallback('auth0-existing', state);

      // Assert
      expect(userRepo.save).not.toHaveBeenCalled();
      expect(result.isNewUser).toBe(false);
    });

    it('throws UnauthorizedException when user absent and autoCreateUsers=false', async () => {
      // Arrange
      const mockProvider = buildMockAuth0SsoProvider();
      const userRepo = buildMockUserRepo();
      userRepo.findOne.mockResolvedValue(null);

      const { service, providerRepo } = buildSsoService(
        buildMockProviderRepo(),
        buildMockConnectionRepo(),
        userRepo,
        buildMockUserRoleRepo(),
        buildMockOauth2Factory(mockProvider),
      );
      const entity = makeAuth0ProviderEntity({ autoCreateUsers: false });
      providerRepo.findOne.mockResolvedValueOnce(entity);
      const { state } = await service.initiateAuth(ORG_ID, PROVIDER_ID);
      providerRepo.findOne.mockResolvedValueOnce(entity);

      // Act & Assert
      await expect(
        service.handleCallback('auth0-no-auto', state),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('assigns the defaultRoleId when set on the auth0 provider', async () => {
      // Arrange
      const mockProvider = buildMockAuth0SsoProvider();
      const userRepo = buildMockUserRepo();
      userRepo.findOne.mockResolvedValue(null);
      const userRoleRepo = buildMockUserRoleRepo();

      const { service, providerRepo } = buildSsoService(
        buildMockProviderRepo(),
        buildMockConnectionRepo(),
        userRepo,
        userRoleRepo,
        buildMockOauth2Factory(mockProvider),
      );
      const entity = makeAuth0ProviderEntity({
        autoCreateUsers: true,
        defaultRoleId: 'role-viewer-uuid',
      });
      providerRepo.findOne.mockResolvedValueOnce(entity);
      const { state } = await service.initiateAuth(ORG_ID, PROVIDER_ID);
      providerRepo.findOne.mockResolvedValueOnce(entity);

      // Act
      await service.handleCallback('auth0-with-role', state);

      // Assert — a userRole record is created with the default role
      expect(userRoleRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ role_id: 'role-viewer-uuid' }),
      );
      expect(userRoleRepo.save).toHaveBeenCalled();
    });
  });

  // ── unlinkConnection — only auth method guard ─────────────────────────────

  describe('unlinkConnection() with auth0 as sole auth method', () => {
    it('throws BadRequestException when auth0 connection is the only auth method and no password', async () => {
      // Arrange
      const { service, connectionRepo, userRepo } = buildSsoService();
      connectionRepo.findOne.mockResolvedValue(makeAuth0ConnectionEntity());
      // No password set (SSO-only account)
      userRepo.findOne.mockResolvedValue(makeAuth0UserEntity({ password: '' }));
      // Only one connection remaining
      connectionRepo.count.mockResolvedValue(1);

      // Act & Assert
      await expect(
        service.unlinkConnection(USER_ID, CONNECTION_ID),
      ).rejects.toThrow(BadRequestException);
    });

    it('allows unlinking when user has a password set even with one connection', async () => {
      // Arrange
      const { service, connectionRepo, userRepo } = buildSsoService();
      connectionRepo.findOne.mockResolvedValue(makeAuth0ConnectionEntity());
      userRepo.findOne.mockResolvedValue(
        makeAuth0UserEntity({ password: 'hashed-pw' }),
      );
      connectionRepo.count.mockResolvedValue(1);

      // Act
      await service.unlinkConnection(USER_ID, CONNECTION_ID);

      // Assert
      expect(connectionRepo.remove).toHaveBeenCalledWith(
        expect.objectContaining({ id: CONNECTION_ID }),
      );
    });

    it('allows unlinking auth0 when another SSO connection exists (count >= 2)', async () => {
      // Arrange
      const { service, connectionRepo, userRepo } = buildSsoService();
      connectionRepo.findOne.mockResolvedValue(makeAuth0ConnectionEntity());
      userRepo.findOne.mockResolvedValue(makeAuth0UserEntity({ password: '' }));
      // Still has Google connection
      connectionRepo.count.mockResolvedValue(2);

      // Act
      await service.unlinkConnection(USER_ID, CONNECTION_ID);

      // Assert
      expect(connectionRepo.remove).toHaveBeenCalled();
    });

    it('throws NotFoundException when the auth0 connection ID does not exist', async () => {
      // Arrange
      const { service, connectionRepo } = buildSsoService();
      connectionRepo.findOne.mockResolvedValue(null);

      // Act & Assert
      await expect(
        service.unlinkConnection(USER_ID, 'nonexistent-conn-id'),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
