/**
 * Unit tests for SsoController
 *
 * Covers: all endpoints — public (list, initiate, callback redirect, callback API),
 * admin provider CRUD, user connection management.
 * SsoService is fully mocked — no real DB or HTTP.
 */

import {
  BadRequestException,
  UnauthorizedException,
} from '@nestjs/common';
import { Response } from 'express';
import { SsoController } from '../sso.controller';
import { SsoService } from '../sso.service';
import {
  SsoProviderType,
} from '../interfaces';
import {
  CreateSsoProviderDto,
  UpdateSsoProviderDto,
  SsoProviderResponseDto,
  SsoConnectionResponseDto,
  SsoAuthResponseDto,
  SsoInitiateResponseDto,
  SsoCallbackDto,
} from '../dto';
import { AuthenticatedUser } from '../../auth/interfaces/jwt-payload.interface';

// ─── Fixtures ────────────────────────────────────────────────────────────────

const ORG_ID = 'org-ctrl-001';
const PROVIDER_ID = 'prov-ctrl-001';
const USER_ID = 'user-ctrl-001';
const CONNECTION_ID = 'conn-ctrl-001';

function makeUser(overrides: Partial<AuthenticatedUser> = {}): AuthenticatedUser {
  return {
    userId: USER_ID,
    email: 'admin@example.com',
    firstName: 'Admin',
    lastName: 'User',
    roles: ['administrator'],
    permissions: ['sso:read', 'sso:write', 'sso:delete'],
    organizationId: ORG_ID,
    tenantId: 'tenant-001',
    ...overrides,
  };
}

function makeProviderResponse(overrides: Partial<SsoProviderResponseDto> = {}): SsoProviderResponseDto {
  return {
    id: PROVIDER_ID,
    organizationId: ORG_ID,
    name: 'Google OAuth',
    providerType: SsoProviderType.OAUTH2,
    providerName: 'google',
    enabled: true,
    clientId: 'client-i...',
    callbackUrl: 'http://localhost:3000/api/sso/callback/google',
    allowedDomains: [],
    autoCreateUsers: false,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
    ...overrides,
  };
}

function makeConnectionResponse(overrides: Partial<SsoConnectionResponseDto> = {}): SsoConnectionResponseDto {
  return {
    id: CONNECTION_ID,
    providerType: SsoProviderType.OAUTH2,
    providerName: 'google',
    email: 'user@example.com',
    displayName: 'Alice Smith',
    lastLoginAt: new Date(),
    createdAt: new Date(),
    ...overrides,
  };
}

function makeAuthResponse(): SsoAuthResponseDto {
  return {
    accessToken: 'jwt-access-tok',
    refreshToken: 'refresh-tok-abc',
    expiresIn: 86400,
    tokenType: 'Bearer',
    isNewUser: false,
    user: {
      id: USER_ID,
      email: 'user@example.com',
      firstName: 'Alice',
      lastName: 'Smith',
      roles: [],
      permissions: [],
    },
  };
}

// ─── Controller factory ───────────────────────────────────────────────────────

function buildController() {
  const mockService: jest.Mocked<Pick<SsoService,
    | 'listEnabledProviders'
    | 'initiateAuth'
    | 'handleCallback'
    | 'listProviders'
    | 'createProvider'
    | 'getProvider'
    | 'updateProvider'
    | 'deleteProvider'
    | 'getUserConnections'
    | 'unlinkConnection'
  >> = {
    listEnabledProviders: jest.fn().mockResolvedValue([makeProviderResponse()]),
    initiateAuth: jest.fn().mockResolvedValue({ authorizationUrl: 'https://auth.example.com/', state: 'st-abc' } as SsoInitiateResponseDto),
    handleCallback: jest.fn().mockResolvedValue(makeAuthResponse()),
    listProviders: jest.fn().mockResolvedValue([makeProviderResponse()]),
    createProvider: jest.fn().mockResolvedValue(makeProviderResponse()),
    getProvider: jest.fn().mockResolvedValue(makeProviderResponse()),
    updateProvider: jest.fn().mockResolvedValue(makeProviderResponse({ enabled: false })),
    deleteProvider: jest.fn().mockResolvedValue(undefined),
    getUserConnections: jest.fn().mockResolvedValue([makeConnectionResponse()]),
    unlinkConnection: jest.fn().mockResolvedValue(undefined),
  };

  const controller = new SsoController(mockService as unknown as SsoService);
  return { controller, mockService };
}

function buildMockResponse(): jest.Mocked<Pick<Response, 'redirect'>> {
  return { redirect: jest.fn() };
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('SsoController', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ── Public endpoints ──────────────────────────────────────────────────────

  describe('listEnabledProviders()', () => {
    it('delegates to ssoService.listEnabledProviders() with the organizationId', async () => {
      // Arrange
      const { controller, mockService } = buildController();

      // Act
      const result = await controller.listEnabledProviders(ORG_ID);

      // Assert
      expect(mockService.listEnabledProviders).toHaveBeenCalledWith(ORG_ID);
      expect(result).toHaveLength(1);
      expect(result[0].providerName).toBe('google');
    });
  });

  describe('initiateAuth()', () => {
    it('calls ssoService.initiateAuth() and returns authorizationUrl + state', async () => {
      // Arrange
      const { controller, mockService } = buildController();
      const body = { organizationId: ORG_ID, providerId: PROVIDER_ID };

      // Act
      const result = await controller.initiateAuth(body);

      // Assert
      expect(mockService.initiateAuth).toHaveBeenCalledWith(ORG_ID, PROVIDER_ID, undefined);
      expect(result.authorizationUrl).toBeDefined();
      expect(result.state).toBe('st-abc');
    });

    it('passes redirectUrl when provided', async () => {
      // Arrange
      const { controller, mockService } = buildController();
      const body = {
        organizationId: ORG_ID,
        providerId: PROVIDER_ID,
        redirectUrl: 'http://app.example.com/dashboard',
      };

      // Act
      await controller.initiateAuth(body);

      // Assert
      expect(mockService.initiateAuth).toHaveBeenCalledWith(
        ORG_ID,
        PROVIDER_ID,
        'http://app.example.com/dashboard',
      );
    });
  });

  // ── callbackRedirect ──────────────────────────────────────────────────────

  describe('callbackRedirect()', () => {
    it('redirects to the frontend with tokens on successful callback', async () => {
      // Arrange
      const { controller } = buildController();
      const res = buildMockResponse();

      // Act
      await controller.callbackRedirect('google', 'auth-code', 'valid-state', res as unknown as Response);

      // Assert
      expect(res.redirect).toHaveBeenCalledWith(
        expect.stringContaining('access_token=jwt-access-tok'),
      );
    });

    it('throws BadRequestException when code is missing', async () => {
      // Arrange
      const { controller } = buildController();
      const res = buildMockResponse();

      // Act & Assert
      await expect(
        controller.callbackRedirect('google', '', 'state', res as unknown as Response),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws BadRequestException when state is missing', async () => {
      // Arrange
      const { controller } = buildController();
      const res = buildMockResponse();

      // Act & Assert
      await expect(
        controller.callbackRedirect('google', 'code', '', res as unknown as Response),
      ).rejects.toThrow(BadRequestException);
    });

    it('redirects to SSO error page when handleCallback() throws', async () => {
      // Arrange
      const { controller, mockService } = buildController();
      mockService.handleCallback.mockRejectedValueOnce(new UnauthorizedException('Invalid state'));
      const res = buildMockResponse();

      // Act
      await controller.callbackRedirect('google', 'bad-code', 'bad-state', res as unknown as Response);

      // Assert
      expect(res.redirect).toHaveBeenCalledWith(expect.stringContaining('sso/error'));
      expect(res.redirect).toHaveBeenCalledWith(expect.stringContaining('Invalid'));
    });

    it('includes is_new_user=true in redirect URL for new users', async () => {
      // Arrange
      const { controller, mockService } = buildController();
      const newUserResponse = { ...makeAuthResponse(), isNewUser: true };
      mockService.handleCallback.mockResolvedValueOnce(newUserResponse);
      const res = buildMockResponse();

      // Act
      await controller.callbackRedirect('google', 'code', 'state', res as unknown as Response);

      // Assert
      expect(res.redirect).toHaveBeenCalledWith(expect.stringContaining('is_new_user=true'));
    });
  });

  // ── callback API endpoint ─────────────────────────────────────────────────

  describe('callback() POST', () => {
    it('returns SsoAuthResponseDto on successful API callback', async () => {
      // Arrange
      const { controller, mockService } = buildController();
      const dto: SsoCallbackDto = { code: 'api-code', state: 'api-state' };

      // Act
      const result = await controller.callback(dto);

      // Assert
      expect(mockService.handleCallback).toHaveBeenCalledWith('api-code', 'api-state');
      expect(result.accessToken).toBe('jwt-access-tok');
      expect(result.tokenType).toBe('Bearer');
    });
  });

  // ── Admin provider CRUD ───────────────────────────────────────────────────

  describe('listProviders()', () => {
    it('returns all providers for the authenticated users organization', async () => {
      // Arrange
      const { controller, mockService } = buildController();
      const req = { user: makeUser() };

      // Act
      const result = await controller.listProviders(req);

      // Assert
      expect(mockService.listProviders).toHaveBeenCalledWith(ORG_ID);
      expect(result).toHaveLength(1);
    });

    it('throws BadRequestException when user has no organizationId', async () => {
      // Arrange
      const { controller } = buildController();
      const req = { user: makeUser({ organizationId: undefined }) };

      // Act & Assert
      await expect(controller.listProviders(req as unknown as { user: AuthenticatedUser })).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('createProvider()', () => {
    it('creates and returns a new provider for the organization', async () => {
      // Arrange
      const { controller, mockService } = buildController();
      const req = { user: makeUser() };
      const dto: CreateSsoProviderDto = {
        name: 'Google OAuth',
        providerType: SsoProviderType.OAUTH2,
        providerName: 'google',
        clientId: 'cid',
        clientSecret: 'csec',
      };

      // Act
      const result = await controller.createProvider(req, dto);

      // Assert
      expect(mockService.createProvider).toHaveBeenCalledWith(ORG_ID, dto);
      expect(result.id).toBe(PROVIDER_ID);
    });

    it('throws BadRequestException when user has no organizationId', async () => {
      // Arrange
      const { controller } = buildController();
      const req = { user: makeUser({ organizationId: undefined }) };
      const dto: CreateSsoProviderDto = {
        name: 'G',
        providerType: SsoProviderType.OAUTH2,
        providerName: 'google',
      };

      // Act & Assert
      await expect(controller.createProvider(req as unknown as { user: AuthenticatedUser }, dto)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('getProvider()', () => {
    it('returns the provider response DTO', async () => {
      // Arrange
      const { controller, mockService } = buildController();
      const req = { user: makeUser() };

      // Act
      const result = await controller.getProvider(req, PROVIDER_ID);

      // Assert
      expect(mockService.getProvider).toHaveBeenCalledWith(ORG_ID, PROVIDER_ID);
      expect(result.providerName).toBe('google');
    });

    it('throws BadRequestException when user has no organizationId', async () => {
      // Arrange
      const { controller } = buildController();
      const req = { user: makeUser({ organizationId: undefined }) };

      // Act & Assert
      await expect(controller.getProvider(req as unknown as { user: AuthenticatedUser }, PROVIDER_ID)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('updateProvider()', () => {
    it('updates and returns the provider with new values', async () => {
      // Arrange
      const { controller, mockService } = buildController();
      const req = { user: makeUser() };
      const dto: UpdateSsoProviderDto = { enabled: false };

      // Act
      const result = await controller.updateProvider(req, PROVIDER_ID, dto);

      // Assert
      expect(mockService.updateProvider).toHaveBeenCalledWith(ORG_ID, PROVIDER_ID, dto);
      expect(result.enabled).toBe(false);
    });

    it('throws BadRequestException when user has no organizationId', async () => {
      // Arrange
      const { controller } = buildController();
      const req = { user: makeUser({ organizationId: undefined }) };

      // Act & Assert
      await expect(
        controller.updateProvider(req as unknown as { user: AuthenticatedUser }, PROVIDER_ID, {}),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('deleteProvider()', () => {
    it('calls ssoService.deleteProvider() and returns void', async () => {
      // Arrange
      const { controller, mockService } = buildController();
      const req = { user: makeUser() };

      // Act
      await controller.deleteProvider(req, PROVIDER_ID);

      // Assert
      expect(mockService.deleteProvider).toHaveBeenCalledWith(ORG_ID, PROVIDER_ID);
    });

    it('throws BadRequestException when user has no organizationId', async () => {
      // Arrange
      const { controller } = buildController();
      const req = { user: makeUser({ organizationId: undefined }) };

      // Act & Assert
      await expect(
        controller.deleteProvider(req as unknown as { user: AuthenticatedUser }, PROVIDER_ID),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ── User connection management ────────────────────────────────────────────

  describe('listConnections()', () => {
    it('returns all connections for the authenticated user', async () => {
      // Arrange
      const { controller, mockService } = buildController();
      const req = { user: makeUser() };

      // Act
      const result = await controller.listConnections(req);

      // Assert
      expect(mockService.getUserConnections).toHaveBeenCalledWith(USER_ID);
      expect(result).toHaveLength(1);
      expect(result[0].email).toBe('user@example.com');
    });
  });

  describe('unlinkConnection()', () => {
    it('removes the SSO connection for the authenticated user', async () => {
      // Arrange
      const { controller, mockService } = buildController();
      const req = { user: makeUser() };

      // Act
      await controller.unlinkConnection(req, CONNECTION_ID);

      // Assert
      expect(mockService.unlinkConnection).toHaveBeenCalledWith(USER_ID, CONNECTION_ID);
    });
  });
});
