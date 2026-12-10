/**
 * Unit tests for OAuth2ProviderService configured for Auth0.
 *
 * Covers: getType(), getName(), getAuthorizationUrl() (including audience/scopes),
 * handleCallback(), getUserProfile() (field mapping + email_verified), and refreshToken().
 * global.fetch is mocked — no real HTTP calls.
 */

import { OAuth2ProviderService } from '../providers/oauth2.provider';
import {
  SsoProviderConfig,
  SsoProviderType,
  OAuth2Provider,
} from '../interfaces';

// ─── Mock fetch globally ──────────────────────────────────────────────────────

const mockFetch = jest.fn();
global.fetch = mockFetch as unknown as typeof fetch;

// ─── Constants ────────────────────────────────────────────────────────────────

const AUTH0_DOMAIN = 'test-tenant.auth0.com';
const AUTH0_AUTHORIZATION_URL = `https://${AUTH0_DOMAIN}/authorize`;
const AUTH0_TOKEN_URL = `https://${AUTH0_DOMAIN}/oauth/token`;
const AUTH0_USERINFO_URL = `https://${AUTH0_DOMAIN}/userinfo`;

const BASE_DATE = new Date('2026-01-01T00:00:00Z');

// ─── Fixtures ────────────────────────────────────────────────────────────────

function makeAuth0Config(overrides: Partial<SsoProviderConfig> = {}): SsoProviderConfig {
  return {
    id: 'auth0-provider-001',
    organizationId: 'org-001',
    name: 'Auth0 SSO',
    providerType: SsoProviderType.OAUTH2,
    providerName: OAuth2Provider.AUTH0,
    enabled: true,
    clientId: 'auth0-client-id',
    clientSecret: 'auth0-client-secret',
    callbackUrl: `https://app.example.com/api/sso/callback/auth0`,
    authorizationUrl: AUTH0_AUTHORIZATION_URL,
    tokenUrl: AUTH0_TOKEN_URL,
    userInfoUrl: AUTH0_USERINFO_URL,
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

function makeAuth0Profile(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    sub: 'auth0|user-sub-001',
    email: 'alice@example.com',
    email_verified: true,
    given_name: 'Alice',
    family_name: 'Smith',
    name: 'Alice Smith',
    picture: 'https://auth0.example.com/avatars/alice.png',
    locale: 'en-US',
    ...overrides,
  };
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('OAuth2ProviderService (Auth0)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ── getType / getName ─────────────────────────────────────────────────────

  describe('getType()', () => {
    it('returns SsoProviderType.OAUTH2 for Auth0 provider', () => {
      // Arrange & Act
      const provider = new OAuth2ProviderService(makeAuth0Config());

      // Assert
      expect(provider.getType()).toBe(SsoProviderType.OAUTH2);
    });
  });

  describe('getName()', () => {
    it("returns 'auth0'", () => {
      // Arrange
      const provider = new OAuth2ProviderService(makeAuth0Config());

      // Act & Assert
      expect(provider.getName()).toBe(OAuth2Provider.AUTH0);
      expect(provider.getName()).toBe('auth0');
    });
  });

  // ── getAuthorizationUrl ───────────────────────────────────────────────────

  describe('getAuthorizationUrl()', () => {
    it('builds an Auth0 authorization URL pointing to the configured domain', async () => {
      // Arrange
      const provider = new OAuth2ProviderService(makeAuth0Config());

      // Act
      const url = await provider.getAuthorizationUrl('state-abc');

      // Assert
      expect(url).toContain(AUTH0_AUTHORIZATION_URL);
      expect(url).toContain(`${AUTH0_DOMAIN}/authorize`);
    });

    it('includes the state parameter', async () => {
      // Arrange
      const provider = new OAuth2ProviderService(makeAuth0Config());

      // Act
      const url = await provider.getAuthorizationUrl('state-xyz-456');

      // Assert
      expect(url).toContain('state=state-xyz-456');
    });

    it('includes client_id and response_type=code', async () => {
      // Arrange
      const provider = new OAuth2ProviderService(makeAuth0Config());

      // Act
      const url = await provider.getAuthorizationUrl('s1');

      // Assert
      expect(url).toContain('client_id=auth0-client-id');
      expect(url).toContain('response_type=code');
    });

    it('includes openid scope for OIDC compliance', async () => {
      // Arrange — scopes: undefined lets the provider fall back to Auth0 preset
      // (an empty array [] is truthy, so it must be undefined/null to use the preset)
      const provider = new OAuth2ProviderService(makeAuth0Config({ scopes: undefined }));

      // Act
      const url = await provider.getAuthorizationUrl('s2');

      // Assert — Auth0 preset includes openid, email, profile, offline_access
      expect(url).toContain('openid');
    });

    it('includes offline_access scope when using Auth0 preset scopes', async () => {
      // Arrange — pass preset scopes explicitly (as the provider would resolve them)
      const provider = new OAuth2ProviderService(
        makeAuth0Config({ scopes: ['openid', 'email', 'profile', 'offline_access'] }),
      );

      // Act
      const url = await provider.getAuthorizationUrl('s3');

      // Assert
      expect(url).toContain('offline_access');
    });

    it('appends audience from metadata when present', async () => {
      // Arrange
      const provider = new OAuth2ProviderService(
        makeAuth0Config({ metadata: { audience: 'https://api.example.com' } }),
      );

      // Act
      const url = await provider.getAuthorizationUrl('s4');

      // Assert
      expect(url).toContain('audience=https%3A%2F%2Fapi.example.com');
    });

    it('does NOT append audience when metadata.audience is absent', async () => {
      // Arrange
      const provider = new OAuth2ProviderService(makeAuth0Config({ metadata: {} }));

      // Act
      const url = await provider.getAuthorizationUrl('s5');

      // Assert
      expect(url).not.toContain('audience');
    });

    it('does NOT append audience when metadata is not set', async () => {
      // Arrange
      const provider = new OAuth2ProviderService(makeAuth0Config({ metadata: undefined }));

      // Act
      const url = await provider.getAuthorizationUrl('s6');

      // Assert
      expect(url).not.toContain('audience');
    });

    it('appends nonce parameter when provided', async () => {
      // Arrange
      const provider = new OAuth2ProviderService(makeAuth0Config());

      // Act
      const url = await provider.getAuthorizationUrl('s7', 'nonce-abc-789');

      // Assert
      expect(url).toContain('nonce=nonce-abc-789');
    });

    it('omits nonce parameter when not provided', async () => {
      // Arrange
      const provider = new OAuth2ProviderService(makeAuth0Config());

      // Act
      const url = await provider.getAuthorizationUrl('s8');

      // Assert
      expect(url).not.toContain('nonce=');
    });

    it('includes redirect_uri pointing to the callback URL', async () => {
      // Arrange
      const provider = new OAuth2ProviderService(makeAuth0Config());

      // Act
      const url = await provider.getAuthorizationUrl('s9');

      // Assert
      expect(url).toContain('redirect_uri=');
      expect(url).toContain('callback%2Fauth0');
    });

    it('uses custom scopes from config when provided', async () => {
      // Arrange
      const provider = new OAuth2ProviderService(
        makeAuth0Config({ scopes: ['openid', 'email', 'read:reports'] }),
      );

      // Act
      const url = await provider.getAuthorizationUrl('s10');

      // Assert
      expect(url).toContain('read%3Areports');
    });

    it('audience and nonce can both be present simultaneously', async () => {
      // Arrange
      const provider = new OAuth2ProviderService(
        makeAuth0Config({ metadata: { audience: 'https://api.example.com/v2' } }),
      );

      // Act
      const url = await provider.getAuthorizationUrl('s11', 'nonce-combo');

      // Assert
      expect(url).toContain('audience=');
      expect(url).toContain('nonce=nonce-combo');
    });
  });

  // ── handleCallback ────────────────────────────────────────────────────────

  describe('handleCallback()', () => {
    it('exchanges the authorization code for tokens and returns SsoAuthResult', async () => {
      // Arrange
      const tokenResponse = {
        access_token: 'auth0-access-tok-001',
        refresh_token: 'auth0-refresh-tok-001',
        expires_in: 86400,
        token_type: 'Bearer',
      };
      const profileResponse = makeAuth0Profile();
      mockFetch
        .mockResolvedValueOnce(mockJsonResponse(tokenResponse))
        .mockResolvedValueOnce(mockJsonResponse(profileResponse));

      const provider = new OAuth2ProviderService(makeAuth0Config());

      // Act
      const result = await provider.handleCallback('auth-code-001', 'state-001');

      // Assert
      expect(result.success).toBe(true);
      expect(result.user).toBeDefined();
      expect(result.error).toBeUndefined();
    });

    it('maps Auth0 user profile correctly in the callback result', async () => {
      // Arrange
      const tokenResponse = {
        access_token: 'auth0-access-tok-002',
        expires_in: 3600,
        token_type: 'Bearer',
      };
      const profileResponse = makeAuth0Profile({
        sub: 'auth0|unique-sub-002',
        email: 'bob@corp.example.com',
        given_name: 'Bob',
        family_name: 'Builder',
      });
      mockFetch
        .mockResolvedValueOnce(mockJsonResponse(tokenResponse))
        .mockResolvedValueOnce(mockJsonResponse(profileResponse));

      const provider = new OAuth2ProviderService(makeAuth0Config());

      // Act
      const result = await provider.handleCallback('code-002', 'state-002');

      // Assert
      expect(result.success).toBe(true);
      expect(result.user?.externalId).toBe('auth0|unique-sub-002');
      expect(result.user?.email).toBe('bob@corp.example.com');
      expect(result.user?.firstName).toBe('Bob');
      expect(result.user?.lastName).toBe('Builder');
    });

    it('returns a failure SsoAuthResult when the token exchange fails', async () => {
      // Arrange
      mockFetch.mockResolvedValueOnce({
        ok: false,
        text: jest.fn().mockResolvedValue('{"error":"invalid_grant","error_description":"Authorization code expired"}'),
      });

      const provider = new OAuth2ProviderService(makeAuth0Config());

      // Act
      const result = await provider.handleCallback('expired-code', 'state-003');

      // Assert
      expect(result.success).toBe(false);
      expect(result.error).toContain('Token exchange failed');
      expect(result.errorCode).toBe('OAUTH_ERROR');
      expect(result.user).toBeUndefined();
    });

    it('returns a failure SsoAuthResult when the userinfo call fails', async () => {
      // Arrange
      const tokenResponse = {
        access_token: 'valid-access-tok',
        expires_in: 3600,
        token_type: 'Bearer',
      };
      mockFetch
        .mockResolvedValueOnce(mockJsonResponse(tokenResponse))
        .mockResolvedValueOnce({
          ok: false,
          statusText: 'Unauthorized',
          json: jest.fn(),
        });

      const provider = new OAuth2ProviderService(makeAuth0Config());

      // Act
      const result = await provider.handleCallback('code-ok', 'state-004');

      // Assert
      expect(result.success).toBe(false);
      expect(result.errorCode).toBe('OAUTH_ERROR');
    });

    it('returns a failure SsoAuthResult when an unexpected error is thrown', async () => {
      // Arrange
      mockFetch.mockRejectedValueOnce(new Error('Network error'));

      const provider = new OAuth2ProviderService(makeAuth0Config());

      // Act
      const result = await provider.handleCallback('code-net', 'state-005');

      // Assert
      expect(result.success).toBe(false);
      expect(result.error).toContain('Network error');
      expect(result.errorCode).toBe('OAUTH_ERROR');
    });

    it('posts the correct grant_type and code to the token endpoint', async () => {
      // Arrange
      const tokenResponse = {
        access_token: 'tok',
        expires_in: 3600,
        token_type: 'Bearer',
      };
      mockFetch
        .mockResolvedValueOnce(mockJsonResponse(tokenResponse))
        .mockResolvedValueOnce(mockJsonResponse(makeAuth0Profile()));

      const provider = new OAuth2ProviderService(makeAuth0Config());

      // Act
      await provider.handleCallback('exchange-code', 'state-006');

      // Assert — first fetch call is the token exchange
      const [tokenCallUrl, tokenCallOptions] = mockFetch.mock.calls[0];
      expect(tokenCallUrl).toBe(AUTH0_TOKEN_URL);
      expect(tokenCallOptions?.method).toBe('POST');
      const body = tokenCallOptions?.body?.toString() ?? '';
      expect(body).toContain('grant_type=authorization_code');
      expect(body).toContain('code=exchange-code');
    });
  });

  // ── getUserProfile ────────────────────────────────────────────────────────

  describe('getUserProfile()', () => {
    it('fetches profile from the configured Auth0 /userinfo endpoint', async () => {
      // Arrange
      mockFetch.mockResolvedValueOnce(mockJsonResponse(makeAuth0Profile()));
      const provider = new OAuth2ProviderService(makeAuth0Config());

      // Act
      await provider.getUserProfile('access-tok-001');

      // Assert
      const [calledUrl, calledOptions] = mockFetch.mock.calls[0];
      expect(calledUrl).toBe(AUTH0_USERINFO_URL);
      expect(calledOptions?.headers?.Authorization).toBe('Bearer access-tok-001');
    });

    it('maps Auth0 sub claim to externalId', async () => {
      // Arrange
      mockFetch.mockResolvedValueOnce(
        mockJsonResponse(makeAuth0Profile({ sub: 'auth0|sub-mapping-001' })),
      );
      const provider = new OAuth2ProviderService(makeAuth0Config());

      // Act
      const profile = await provider.getUserProfile('tok-sub');

      // Assert
      expect(profile.externalId).toBe('auth0|sub-mapping-001');
    });

    it('maps email field correctly', async () => {
      // Arrange
      mockFetch.mockResolvedValueOnce(
        mockJsonResponse(makeAuth0Profile({ email: 'carol@example.com' })),
      );
      const provider = new OAuth2ProviderService(makeAuth0Config());

      // Act
      const profile = await provider.getUserProfile('tok-email');

      // Assert
      expect(profile.email).toBe('carol@example.com');
    });

    it('maps given_name to firstName', async () => {
      // Arrange
      mockFetch.mockResolvedValueOnce(
        mockJsonResponse(makeAuth0Profile({ given_name: 'Diana' })),
      );
      const provider = new OAuth2ProviderService(makeAuth0Config());

      // Act
      const profile = await provider.getUserProfile('tok-fn');

      // Assert
      expect(profile.firstName).toBe('Diana');
    });

    it('maps family_name to lastName', async () => {
      // Arrange
      mockFetch.mockResolvedValueOnce(
        mockJsonResponse(makeAuth0Profile({ family_name: 'Prince' })),
      );
      const provider = new OAuth2ProviderService(makeAuth0Config());

      // Act
      const profile = await provider.getUserProfile('tok-ln');

      // Assert
      expect(profile.lastName).toBe('Prince');
    });

    it('maps picture to avatar', async () => {
      // Arrange
      const avatarUrl = 'https://cdn.auth0.com/avatars/dp.png';
      mockFetch.mockResolvedValueOnce(
        mockJsonResponse(makeAuth0Profile({ picture: avatarUrl })),
      );
      const provider = new OAuth2ProviderService(makeAuth0Config());

      // Act
      const profile = await provider.getUserProfile('tok-pic');

      // Assert
      expect(profile.avatar).toBe(avatarUrl);
    });

    it('maps name to displayName', async () => {
      // Arrange
      mockFetch.mockResolvedValueOnce(
        mockJsonResponse(makeAuth0Profile({ name: 'Eve Adamson' })),
      );
      const provider = new OAuth2ProviderService(makeAuth0Config());

      // Act
      const profile = await provider.getUserProfile('tok-dn');

      // Assert
      expect(profile.displayName).toBe('Eve Adamson');
    });

    it('maps locale field', async () => {
      // Arrange
      mockFetch.mockResolvedValueOnce(
        mockJsonResponse(makeAuth0Profile({ locale: 'id-ID' })),
      );
      const provider = new OAuth2ProviderService(makeAuth0Config());

      // Act
      const profile = await provider.getUserProfile('tok-locale');

      // Assert
      expect(profile.locale).toBe('id-ID');
    });

    it('sets emailVerified to true when email_verified is true', async () => {
      // Arrange
      mockFetch.mockResolvedValueOnce(
        mockJsonResponse(makeAuth0Profile({ email_verified: true })),
      );
      const provider = new OAuth2ProviderService(makeAuth0Config());

      // Act
      const profile = await provider.getUserProfile('tok-verified');

      // Assert
      expect(profile.emailVerified).toBe(true);
    });

    it('sets emailVerified to false when email_verified is false', async () => {
      // Arrange
      mockFetch.mockResolvedValueOnce(
        mockJsonResponse(makeAuth0Profile({ email_verified: false })),
      );
      const provider = new OAuth2ProviderService(makeAuth0Config());

      // Act
      const profile = await provider.getUserProfile('tok-unverified');

      // Assert
      expect(profile.emailVerified).toBe(false);
    });

    it('sets emailVerified to false when email_verified is absent', async () => {
      // Arrange
      const rawProfile = makeAuth0Profile();
      delete rawProfile['email_verified'];
      mockFetch.mockResolvedValueOnce(mockJsonResponse(rawProfile));
      const provider = new OAuth2ProviderService(makeAuth0Config());

      // Act
      const profile = await provider.getUserProfile('tok-no-verified');

      // Assert
      expect(profile.emailVerified).toBe(false);
    });

    it('sets providerType to OAUTH2', async () => {
      // Arrange
      mockFetch.mockResolvedValueOnce(mockJsonResponse(makeAuth0Profile()));
      const provider = new OAuth2ProviderService(makeAuth0Config());

      // Act
      const profile = await provider.getUserProfile('tok-type');

      // Assert
      expect(profile.providerType).toBe(SsoProviderType.OAUTH2);
    });

    it('sets providerName to auth0', async () => {
      // Arrange
      mockFetch.mockResolvedValueOnce(mockJsonResponse(makeAuth0Profile()));
      const provider = new OAuth2ProviderService(makeAuth0Config());

      // Act
      const profile = await provider.getUserProfile('tok-pname');

      // Assert
      expect(profile.providerName).toBe(OAuth2Provider.AUTH0);
    });

    it('preserves the raw response in the profile', async () => {
      // Arrange
      const rawData = makeAuth0Profile({ custom_claim: 'value-001' });
      mockFetch.mockResolvedValueOnce(mockJsonResponse(rawData));
      const provider = new OAuth2ProviderService(makeAuth0Config());

      // Act
      const profile = await provider.getUserProfile('tok-raw');

      // Assert
      expect(profile.raw).toBeDefined();
      expect((profile.raw as Record<string, unknown>)['custom_claim']).toBe('value-001');
    });

    it('uses providerId from the config', async () => {
      // Arrange
      mockFetch.mockResolvedValueOnce(mockJsonResponse(makeAuth0Profile()));
      const provider = new OAuth2ProviderService(makeAuth0Config({ id: 'auth0-provider-xyz' }));

      // Act
      const profile = await provider.getUserProfile('tok-pid');

      // Assert
      expect(profile.providerId).toBe('auth0-provider-xyz');
    });

    it('throws when the userinfo endpoint returns a non-OK response', async () => {
      // Arrange
      mockFetch.mockResolvedValueOnce({
        ok: false,
        statusText: 'Unauthorized',
        json: jest.fn(),
      });
      const provider = new OAuth2ProviderService(makeAuth0Config());

      // Act & Assert
      await expect(provider.getUserProfile('invalid-token')).rejects.toThrow(
        'Failed to fetch user profile',
      );
    });

    it('throws when the userinfo endpoint returns 403 Forbidden', async () => {
      // Arrange
      mockFetch.mockResolvedValueOnce({
        ok: false,
        statusText: 'Forbidden',
        json: jest.fn(),
      });
      const provider = new OAuth2ProviderService(makeAuth0Config());

      // Act & Assert
      await expect(provider.getUserProfile('forbidden-token')).rejects.toThrow(
        'Failed to fetch user profile',
      );
    });
  });

  // ── refreshToken ──────────────────────────────────────────────────────────

  describe('refreshToken()', () => {
    it('posts to Auth0 token endpoint with refresh_token grant', async () => {
      // Arrange
      const tokenResponse = {
        access_token: 'new-auth0-access-tok',
        refresh_token: 'new-auth0-refresh-tok',
        expires_in: 86400,
        token_type: 'Bearer',
      };
      mockFetch.mockResolvedValueOnce(mockJsonResponse(tokenResponse));
      const provider = new OAuth2ProviderService(makeAuth0Config());

      // Act
      await provider.refreshToken!('old-refresh-tok');

      // Assert
      const [calledUrl, calledOptions] = mockFetch.mock.calls[0];
      expect(calledUrl).toBe(AUTH0_TOKEN_URL);
      expect(calledOptions?.method).toBe('POST');
      const body = calledOptions?.body?.toString() ?? '';
      expect(body).toContain('grant_type=refresh_token');
      expect(body).toContain('refresh_token=old-refresh-tok');
    });

    it('returns new access and refresh tokens', async () => {
      // Arrange
      const tokenResponse = {
        access_token: 'new-access-tok',
        refresh_token: 'new-refresh-tok',
        expires_in: 86400,
        token_type: 'Bearer',
      };
      mockFetch.mockResolvedValueOnce(mockJsonResponse(tokenResponse));
      const provider = new OAuth2ProviderService(makeAuth0Config());

      // Act
      const result = await provider.refreshToken!('old-refresh-tok');

      // Assert
      expect(result.accessToken).toBe('new-access-tok');
      expect(result.refreshToken).toBe('new-refresh-tok');
      expect(result.expiresIn).toBe(86400);
    });

    it('returns undefined refreshToken when server omits it', async () => {
      // Arrange — Auth0 may not rotate the refresh token on every refresh
      const tokenResponse = {
        access_token: 'rotated-access-tok',
        expires_in: 3600,
        token_type: 'Bearer',
      };
      mockFetch.mockResolvedValueOnce(mockJsonResponse(tokenResponse));
      const provider = new OAuth2ProviderService(makeAuth0Config());

      // Act
      const result = await provider.refreshToken!('stable-refresh-tok');

      // Assert
      expect(result.accessToken).toBe('rotated-access-tok');
      expect(result.refreshToken).toBeUndefined();
    });

    it('throws when the token endpoint returns a non-OK response', async () => {
      // Arrange
      mockFetch.mockResolvedValueOnce({
        ok: false,
        statusText: 'Unauthorized',
        text: jest.fn(),
      });
      const provider = new OAuth2ProviderService(makeAuth0Config());

      // Act & Assert
      await expect(provider.refreshToken!('expired-refresh-tok')).rejects.toThrow(
        'Token refresh failed',
      );
    });

    it('includes client_id and client_secret in the refresh request', async () => {
      // Arrange
      mockFetch.mockResolvedValueOnce(
        mockJsonResponse({ access_token: 'tok', expires_in: 3600, token_type: 'Bearer' }),
      );
      const provider = new OAuth2ProviderService(
        makeAuth0Config({ clientId: 'my-client-id', clientSecret: 'my-client-secret' }),
      );

      // Act
      await provider.refreshToken!('rt-001');

      // Assert
      const body = mockFetch.mock.calls[0][1]?.body?.toString() ?? '';
      expect(body).toContain('client_id=my-client-id');
      expect(body).toContain('client_secret=my-client-secret');
    });
  });
});
