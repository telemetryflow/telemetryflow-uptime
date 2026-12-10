/**
 * JWT Payload Interface
 * Defines the structure of data stored in JWT tokens
 */
export interface JwtPayload {
  /** User ID (subject) */
  sub: string;
  /** User email */
  email: string;
  // NOTE: roles/permissions are deliberately NOT carried in the JWT. They are
  // re-loaded from the DB on every request (AuthService.validateUser) and
  // returned to the client in the login/refresh response body + /auth/me.
  // Embedding them bloated the token (admin ~8.3 KB) past the frontend nginx
  // header buffer, 400-ing every /api call before it reached the backend.
  /** Tenant ID for multi-tenancy */
  tenantId: string | null;
  /** Organization ID */
  organizationId: string | null;
  /** Session ID for session tracking */
  sessionId?: string;
  /** Token issued at (Unix timestamp) */
  iat?: number;
  /** Token expiration (Unix timestamp) */
  exp?: number;
}

/**
 * Authenticated user attached to request
 */
export interface AuthenticatedUser {
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
  roles: string[];
  permissions: string[];
  tenantId: string | null;
  organizationId: string | null;
  sessionId?: string;
}
