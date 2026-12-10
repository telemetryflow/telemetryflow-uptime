/**
 * Unit tests for OAuth2ProviderService and OAuth2ProviderFactory
 *
 * Covers: getType(), getName(), getAuthorizationUrl(), handleCallback(),
 * getUserProfile(), refreshToken(), and profile mapping for Google/GitHub/Microsoft.
 * global.fetch is mocked — no real HTTP calls.
 */

import { OAuth2ProviderService, OAuth2ProviderFactory } from '../providers/oauth2.provider';
import {
  SsoProviderConfig,
  SsoProviderType,
  OAuth2Provider,
} from '../interfaces';

// ─── Mock fetch globally ──────────────────────────────────────────────────────

const mockFetch = jest.fn();
global.fetch = mockFetch as unknown as typeof fetch;

// ─── Fixtures ────────────────────────────────────────────────────────────────

const BASE_DATE = new Date('2026-01-01T00:00:00Z');

function makeConfig(overrides: Partial<SsoProviderConfig> = {}): SsoProviderConfig {
  return {
    id: 'provider-id-001',
    organizationId: 'org-001',
    name: 'Google OAuth',
    providerType: SsoProviderType.OAUTH2,
    providerName: OAuth2Provider.GOOGLE,
    enabled: true,
    clientId: 'google-client-id',
    clientSecret: 'google-client-secret',
    callbackUrl: 'http://localhost:3000/api/sso/callback/google',
    scopes: [],
    allowedDomains: [],
    autoCreateUsers: false,
    createdAt: BASE_DATE,
    updatedAt: BASE_DATE,
    ...overrides,
  };
}

function mockJsonResponse(data: Record<string, unknown>, ok = true) {
  return Promise.resolve({
    ok,
    statusText: ok ? 'OK' : 'Bad Request',
    json: jest.fn().mockResolvedValue(data),
    text: jest.fn().mockResolvedValue(JSON.stringify(data)),
  });
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('OAuth2ProviderService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ── getType / getName ─────────────────────────────────────────────────────

  describe('getType()', () => {
    it('returns SsoProviderType.OAUTH2', () => {
      // Arrange & Act
      const provider = new OAuth2ProviderService(makeConfig());

      // Assert
      expect(provider.getType()).toBe(SsoProviderType.OAUTH2);
    });
  });

  describe('getName()', () => {
    it('returns the providerName from config', () => {
      // Arrange
      const provider = new OAuth2ProviderService(makeConfig({ providerName: OAuth2Provider.GITHUB }));

      // Act & Assert
      expect(provider.getName()).toBe(OAuth2Provider.GITHUB);
    });
  });

  // ── getAuthorizationUrl ───────────────────────────────────────────────────

  describe('getAuthorizationUrl()', () => {
    it('builds a Google authorization URL with state parameter', async () => {
      // Arrange
      const provider = new OAuth2ProviderService(makeConfig());

      // Act
      const url = await provider.getAuthorizationUrl('state-xyz');

      // Assert
      expect(url).toContain('accounts.google.com');
      expect(url).toContain('state=state-xyz');
      expect(url).toContain('client_id=google-client-id');
      expect(url).toContain('response_type=code');
    });

    it('appends the nonce parameter when provided', async () => {
      // Arrange
      const provider = new OAuth2ProviderService(makeConfig());

      // Act
      const url = await provider.getAuthorizationUrl('state-abc', 'nonce-123');

      // Assert
      expect(url).toContain('nonce=nonce-123');
    });

    it('uses GitHub authorization URL for GitHub provider', async () => {
      // Arrange
      const provider = new OAuth2ProviderService(makeConfig({ providerName: OAuth2Provider.GITHUB }));

      // Act
      const url = await provider.getAuthorizationUrl('s1');

      // Assert
      expect(url).toContain('github.com');
    });

    it('uses Microsoft authorization URL for Microsoft provider', async () => {
      // Arrange
      const provider = new OAuth2ProviderService(
        makeConfig({ providerName: OAuth2Provider.MICROSOFT }),
      );

      // Act
      const url = await provider.getAuthorizationUrl('s2');

      // Assert
      expect(url).toContain('microsoftonline.com');
    });

    it('uses custom authorizationUrl when provider is not a preset', async () => {
      // Arrange
      const customConfig = makeConfig({
        providerName: 'custom',
        authorizationUrl: 'https://my-idp.example.com/auth',
        tokenUrl: 'https://my-idp.example.com/token',
        userInfoUrl: 'https://my-idp.example.com/userinfo',
      });
      const provider = new OAuth2ProviderService(customConfig);

      // Act
      const url = await provider.getAuthorizationUrl('s3');

      // Assert
      expect(url).toContain('my-idp.example.com/auth');
    });

    it('uses custom scopes from config when provided', async () => {
      // Arrange
      const provider = new OAuth2ProviderService(
        makeConfig({ scopes: ['openid', 'email', 'custom_scope'] }),
      );

      // Act
      const url = await provider.getAuthorizationUrl('s4');

      // Assert
      expect(url).toContain('custom_scope');
    });
  });

  // ── handleCallback ────────────────────────────────────────────────────────

  describe('handleCallback()', () => {
    it('returns success with a mapped user profile', async () => {
      // Arrange
      const tokenResponse = {
        access_token: 'access-tok-001',
        expires_in: 3600,
        token_type: 'Bearer',
      };
      const profileResponse = {
        sub: 'google-user-sub-001',
        email: 'alice@example.com',
        email_verified: true,
        given_name: 'Alice',
        family_name: 'Smith',
        name: 'Alice Smith',
        picture: 'https://picsum.photos/100',
        locale: 'en',
      };
      mockFetch
        .mockResolvedValueOnce(mockJsonResponse(tokenResponse)) // token exchange
        .mockResolvedValueOnce(mockJsonResponse(profileResponse)); // userinfo

      const provider = new OAuth2ProviderService(makeConfig());

      // Act
      const result = await provider.handleCallback('auth-code-001', 'state-001');

      // Assert
      expect(result.success).toBe(true);
      expect(result.user?.email).toBe('alice@example.com');
      expect(result.user?.firstName).toBe('Alice');
      expect(result.user?.externalId).toBe('google-user-sub-001');
    });

    it('returns a failure result when the token exchange fails', async () => {
      // Arrange
      mockFetch.mockResolvedValueOnce({
        ok: false,
        text: jest.fn().mockResolvedValue('{"error":"invalid_grant"}'),
      });

      const provider = new OAuth2ProviderService(makeConfig());

      // Act
      const result = await provider.handleCallback('bad-code', 'state-002');

      // Assert
      expect(result.success).toBe(false);
      expect(result.error).toContain('Token exchange failed');
      expect(result.errorCode).toBe('OAUTH_ERROR');
    });

    it('returns a failure result when userinfo fetch fails', async () => {
      // Arrange
      const tokenResponse = { access_token: 'tok', expires_in: 3600, token_type: 'Bearer' };
      mockFetch
        .mockResolvedValueOnce(mockJsonResponse(tokenResponse))
        .mockResolvedValueOnce({ ok: false, statusText: 'Unauthorized', json: jest.fn() });

      const provider = new OAuth2ProviderService(makeConfig());

      // Act
      const result = await provider.handleCallback('code-x', 'state-x');

      // Assert
      expect(result.success).toBe(false);
    });
  });

  // ── getUserProfile ────────────────────────────────────────────────────────

  describe('getUserProfile()', () => {
    it('fetches and maps the Google user profile', async () => {
      // Arrange
      const profileData = {
        sub: 'g-sub-123',
        email: 'user@gmail.com',
        email_verified: true,
        given_name: 'Bob',
        family_name: 'Builder',
        name: 'Bob Builder',
        locale: 'en',
      };
      mockFetch.mockResolvedValueOnce(mockJsonResponse(profileData));
      const provider = new OAuth2ProviderService(makeConfig());

      // Act
      const profile = await provider.getUserProfile('access-tok');

      // Assert
      expect(profile.email).toBe('user@gmail.com');
      expect(profile.firstName).toBe('Bob');
      expect(profile.lastName).toBe('Builder');
      expect(profile.externalId).toBe('g-sub-123');
      expect(profile.providerType).toBe(SsoProviderType.OAUTH2);
    });

    it('maps GitHub-specific fields (id, login, avatar_url)', async () => {
      // Arrange
      const githubProfile = {
        id: 99887766,
        login: 'bob-dev',
        email: 'bob@github.example.com',
        name: 'Bob Developer',
        avatar_url: 'https://github.com/avatar/bob',
      };
      mockFetch.mockResolvedValueOnce(mockJsonResponse(githubProfile));
      const provider = new OAuth2ProviderService(
        makeConfig({ providerName: OAuth2Provider.GITHUB }),
      );

      // Act
      const profile = await provider.getUserProfile('gh-token');

      // Assert
      expect(profile.displayName).toBe('Bob Developer');
      expect(profile.avatar).toBe('https://github.com/avatar/bob');
    });

    it('maps Microsoft-specific fields (givenName, surname)', async () => {
      // Arrange
      const msProfile = {
        id: 'ms-user-id-001',
        mail: 'carol@company.com',
        givenName: 'Carol',
        surname: 'Admin',
        displayName: 'Carol Admin',
      };
      mockFetch.mockResolvedValueOnce(mockJsonResponse(msProfile));
      const provider = new OAuth2ProviderService(
        makeConfig({ providerName: OAuth2Provider.MICROSOFT }),
      );

      // Act
      const profile = await provider.getUserProfile('ms-token');

      // Assert
      expect(profile.email).toBe('carol@company.com');
      expect(profile.firstName).toBe('Carol');
      expect(profile.lastName).toBe('Admin');
    });

    it('throws when userinfo endpoint returns a non-OK response', async () => {
      // Arrange
      mockFetch.mockResolvedValueOnce({ ok: false, statusText: 'Forbidden', json: jest.fn() });
      const provider = new OAuth2ProviderService(makeConfig());

      // Act & Assert
      await expect(provider.getUserProfile('bad-token')).rejects.toThrow('Failed to fetch user profile');
    });
  });

  // ── refreshToken ──────────────────────────────────────────────────────────

  describe('refreshToken()', () => {
    it('exchanges a refresh token and returns new tokens', async () => {
      // Arrange
      const tokenResponse = {
        access_token: 'new-access-tok',
        refresh_token: 'new-refresh-tok',
        expires_in: 3600,
        token_type: 'Bearer',
      };
      mockFetch.mockResolvedValueOnce(mockJsonResponse(tokenResponse));
      const provider = new OAuth2ProviderService(makeConfig());

      // Act
      const result = await provider.refreshToken('old-refresh-tok');

      // Assert
      expect(result.accessToken).toBe('new-access-tok');
      expect(result.refreshToken).toBe('new-refresh-tok');
      expect(result.expiresIn).toBe(3600);
    });

    it('throws when token refresh endpoint returns a non-OK response', async () => {
      // Arrange
      mockFetch.mockResolvedValueOnce({ ok: false, statusText: 'Unauthorized', text: jest.fn() });
      const provider = new OAuth2ProviderService(makeConfig());

      // Act & Assert
      await expect(provider.refreshToken('expired-tok')).rejects.toThrow('Token refresh failed');
    });
  });
});

// ─── OAuth2ProviderFactory ────────────────────────────────────────────────────

describe('OAuth2ProviderFactory', () => {
  it('creates and returns a new OAuth2ProviderService instance', () => {
    // Arrange
    const factory = new OAuth2ProviderFactory();
    const config = makeConfig();

    // Act
    const provider = factory.create(config);

    // Assert
    expect(provider).toBeInstanceOf(OAuth2ProviderService);
    expect(provider.getType()).toBe(SsoProviderType.OAUTH2);
    expect(provider.getName()).toBe(OAuth2Provider.GOOGLE);
  });
});
