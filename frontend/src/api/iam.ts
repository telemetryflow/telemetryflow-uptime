/**
 * IAM API client for TelemetryFlow Platform backend
 * Handles authentication and IAM operations with JWT token management
 *
 * Token storage strategy:
 * - Access tokens: stored in memory only (via the Pinia auth store's `accessToken` ref).
 *   They are NEVER written to localStorage or sessionStorage to limit XSS exposure.
 *   The iamClient receives the current access token at request time via `setAccessToken()`.
 *
 * - Refresh tokens: stored in localStorage.
 *   SECURITY NOTE: Storing refresh tokens in localStorage is a pragmatic tradeoff for
 *   SPAs that cannot set httpOnly cookies from the client side. The ideal approach is to
 *   have the backend set the refresh token as an httpOnly, Secure, SameSite=Strict cookie
 *   so that JavaScript cannot read it at all. Until the backend supports cookie-based
 *   refresh tokens, localStorage is used with the understanding that:
 *     1. The app must enforce strict Content-Security-Policy headers to mitigate XSS.
 *     2. Refresh tokens are long-lived (7 days) so their exposure window is wider than
 *        access tokens (15 min) — this is the primary risk of this approach.
 *     3. Token rotation on every refresh limits the blast radius of a stolen token.
 */

import axios, {
  type AxiosInstance,
  type AxiosRequestConfig,
  type AxiosError,
} from "axios";
import { config } from "@/config";
import { generateMockTokens } from "@/mocks";

// Access tokens are NOT stored in localStorage — they live in the Pinia auth store.
// This key is intentionally absent to prevent accidental writes.
const REFRESH_TOKEN_KEY = "tfo-refresh-token";

// Storage type selected at login time. "local" = localStorage (survives new tabs
// and browser restarts). "session" = sessionStorage (cleared on tab close, NOT
// shared to new tabs). The "Remember Me" checkbox controls this at login.
type StorageType = "local" | "session";

class IamClient {
  private _storageType: StorageType = "local";
  private client: AxiosInstance;
  // Single-flight refresh state. `isRefreshing` marks that ONE /auth/refresh POST
  // is in flight; every other caller (this client's 401 interceptor, the
  // collectorClient 401 interceptor, and the auth store) parks a callback in
  // `refreshSubscribers` and is woken with the single freshly-rotated token
  // (or `null` when the refresh genuinely fails). This is what prevents multiple
  // concurrent refreshes from each consuming the single-use rotating refresh token.
  private isRefreshing = false;
  private refreshSubscribers: Array<(token: string | null) => void> = [];

  // In-memory access token — never persisted to localStorage.
  // Set by the auth store after login/refresh; cleared on logout.
  private _accessToken: string | null = null;

  // Optional callback invoked whenever the token is refreshed internally
  // (e.g. via the 401 response interceptor). The auth store registers this
  // so its reactive `accessToken` ref stays in sync without the store needing
  // to poll or observe the iamClient directly.
  private _onTokenRefreshed: ((accessToken: string) => void) | null = null;

  constructor() {
    this.client = axios.create({
      baseURL: `${config.iamApiUrl}/api/v2`,
      timeout: 30000,
      headers: {
        "Content-Type": "application/json",
      },
    });

    this.setupInterceptors();
  }

  private setupInterceptors(): void {
    // Request interceptor - add JWT token and request tracing ID
    this.client.interceptors.request.use(
      (requestConfig) => {
        // Use in-memory access token — never read from localStorage
        const token = this._accessToken;
        if (token) {
          requestConfig.headers.Authorization = `Bearer ${token}`;
        }

        // Add a unique request ID for distributed tracing
        requestConfig.headers["X-Request-ID"] = crypto.randomUUID();

        return requestConfig;
      },
      (error) => Promise.reject(error),
    );

    // Response interceptor - handle 401 and token refresh
    this.client.interceptors.response.use(
      (response) => response,
      async (error: AxiosError) => {
        const originalRequest = error.config as AxiosRequestConfig & {
          _retry?: boolean;
        };

        // If 401 and not already retrying
        if (error.response?.status === 401 && !originalRequest._retry) {
          // Don't retry these endpoints — retrying them would either create an
          // infinite refresh loop (/auth/refresh) or is pointless (/auth/login,
          // /auth/logout, /auth/register). Protected endpoints like /auth/me
          // should still be retried after a token refresh.
          const noRetryUrls = ["/auth/refresh", "/auth/login", "/auth/logout", "/auth/register"];
          if (noRetryUrls.some((u) => originalRequest.url?.includes(u))) {
            return Promise.reject(error);
          }

          originalRequest._retry = true;

          // Funnel through the ONE shared single-flight refresh. Whether this is
          // the first 401 (becomes the leader that POSTs /auth/refresh) or a
          // concurrent 401 (parks on the subscriber queue), everyone awaits the
          // same in-flight refresh and reuses its single rotated token.
          const newAccessToken = await this.refreshAccessToken();

          if (newAccessToken) {
            // Retry the original request with the freshly-rotated token.
            originalRequest.headers = {
              ...originalRequest.headers,
              Authorization: `Bearer ${newAccessToken}`,
            };
            return this.client(originalRequest);
          }

          // Only a GENUINE refresh failure (refresh token missing/expired/revoked)
          // reaches here — never a lost rotation race, because the losers of that
          // race received the leader's valid token above. Safe to hard-fail.
          this.handleAuthFailure();
          return Promise.reject(error);
        }

        return Promise.reject(error);
      },
    );
  }

  /**
   * THE single shared refresh coordinator. Every refresh path in the app MUST
   * funnel through here:
   *   - this client's 401 response interceptor,
   *   - the collectorClient's 401 response interceptor,
   *   - the auth store's `refreshToken()` / `initializeFromStorage()`.
   *
   * Why this exists: the backend ROTATES the refresh token on every
   * `/auth/refresh` (single-use). A new browser tab has no in-memory access
   * token, so on boot the router guard triggers a refresh at the same moment the
   * feature page fans out many API requests that all 401. If each of those paths
   * fired its own refresh, only the first would win the rotation; the rest would
   * POST an already-consumed token, 401, and trigger a false logout. That was the
   * "re-login on every new tab" bug.
   *
   * Contract:
   *   - If a refresh is already in flight, park on the subscriber queue and
   *     resolve with the SAME token the leader obtains (or `null` on failure).
   *   - Otherwise become the leader: perform the one POST, push the rotated token
   *     into `setTokens()` + the auth store (via `_onTokenRefreshed`), wake all
   *     subscribers, and return the new access token.
   *   - Returns `null` ONLY on a genuine failure (no refresh token, or the
   *     refresh request rejected). Never returns null merely because another
   *     caller was concurrently refreshing.
   */
  async refreshAccessToken(): Promise<string | null> {
    // Mock mode — there is no real backend to POST /auth/refresh to. Regenerate
    // mock tokens from the cached user (mock tokens never expire on a backend)
    // and short-circuit the single-flight / cross-tab machinery, which only
    // exists to coordinate the single-use rotating real refresh token.
    if (config.useMock) {
      const storedUser = localStorage.getItem("tfo-user");
      if (!storedUser) return null;
      try {
        const cached = JSON.parse(storedUser) as { id: string };
        const tokens = generateMockTokens(cached.id);
        this.setTokens(tokens.accessToken, tokens.refreshToken);
        if (this._onTokenRefreshed) {
          this._onTokenRefreshed(tokens.accessToken);
        }
        return tokens.accessToken;
      } catch {
        return null;
      }
    }

    // A refresh is already running IN THIS TAB — await it instead of starting
    // a second one.
    if (this.isRefreshing) {
      return new Promise<string | null>((resolve) => {
        this.refreshSubscribers.push((token) => resolve(token));
      });
    }

    if (!this.getRefreshToken()) {
      // No refresh token at all — genuine failure, nothing to wake.
      return null;
    }

    // Become this tab's leader. Set the flag synchronously (no await before
    // this point) so any caller entering during the awaits below parks as a
    // subscriber.
    this.isRefreshing = true;
    try {
      // MULTI-TAB: `isRefreshing` only spans THIS tab. Two open tabs refreshing
      // at the same moment race on the single-use rotating refresh token — the
      // loser 401s and (before this fix) wiped the winner's freshly-rotated
      // token from localStorage, logging BOTH tabs out. Serialize the actual
      // POST across tabs with the Web Locks API; each waiter re-reads the
      // (possibly rotated) token from localStorage once it holds the lock.
      const accessToken = await this.withCrossTabLock(() =>
        this.performRefresh(),
      );

      // Wake every parked caller with the outcome (rotated token or null).
      this.flushSubscribers(accessToken);
      return accessToken;
    } finally {
      this.isRefreshing = false;
    }
  }

  /**
   * Serialize `fn` across ALL open tabs via the Web Locks API. Browsers
   * without `navigator.locks` fall back to running directly — the
   * rotated-token retry in `performRefresh()` still covers that race.
   */
  private async withCrossTabLock<T>(fn: () => Promise<T>): Promise<T> {
    const locks =
      typeof navigator !== "undefined" ? navigator.locks : undefined;
    if (locks?.request) {
      return locks.request("tfo-auth-refresh", fn) as Promise<T>;
    }
    return fn();
  }

  /**
   * Perform ONE /auth/refresh POST using the LATEST refresh token from
   * localStorage. Must run inside the cross-tab lock.
   *
   * Multi-tab invariants:
   *   1. Re-read the token AFTER acquiring the lock — while this tab waited,
   *      another tab may have rotated it. Serialized refreshes each consume
   *      the newest token, so every tab gets its own valid access token
   *      without ever sharing in-memory access tokens across tabs.
   *   2. If the POST is rejected but localStorage now holds a DIFFERENT
   *      token than the one submitted (lock-less fallback race), retry once
   *      with the newer token instead of treating it as a logout.
   *   3. NEVER clear a refresh token we did not submit — wiping a sibling
   *      tab's fresh rotation is what forced the multi-tab re-login. Also
   *      keep the token on network/5xx errors; only a definitive 4xx
   *      rejection of the CURRENT token clears it.
   */
  private async performRefresh(): Promise<string | null> {
    const submitted = this.getRefreshToken();
    if (!submitted) return null;

    try {
      return await this.postRefresh(submitted);
    } catch (error) {
      const latest = this.getRefreshToken();

      // Another tab rotated while our POST was in flight — retry once with
      // the newer token (covers browsers without Web Locks).
      if (latest && latest !== submitted) {
        try {
          return await this.postRefresh(latest);
        } catch (retryError) {
          this.clearTokensOnAuthRejection(retryError, latest);
          return null;
        }
      }

      this.clearTokensOnAuthRejection(error, submitted);
      return null;
    }
  }

  /** POST /auth/refresh with the given token and persist the rotated pair. */
  private async postRefresh(refreshToken: string): Promise<string> {
    const response = await this.client.post("/auth/refresh", { refreshToken });
    const { accessToken, refreshToken: newRefreshToken } = response.data;
    this.setTokens(accessToken, newRefreshToken);

    // Keep the auth store's reactive accessToken ref in sync without importing
    // the store here (avoids the store ⇄ iamClient circular import).
    if (this._onTokenRefreshed) {
      this._onTokenRefreshed(accessToken);
    }
    return accessToken;
  }

  /**
   * Clear tokens ONLY when the backend definitively rejected the token we
   * actually submitted (4xx) AND localStorage still holds that same token.
   * Network errors / 5xx keep the token so a later retry (or another tab)
   * can still resume the session instead of forcing a re-login.
   */
  private clearTokensOnAuthRejection(error: unknown, submitted: string): void {
    const status = (error as AxiosError | undefined)?.response?.status;
    const isAuthRejection =
      typeof status === "number" && status >= 400 && status < 500;
    if (isAuthRejection && this.getRefreshToken() === submitted) {
      this.clearTokens();
    }
  }

  /**
   * Resolve and clear all parked refresh subscribers with the given result
   * (the rotated access token, or `null` on genuine refresh failure).
   */
  private flushSubscribers(token: string | null): void {
    const subscribers = this.refreshSubscribers;
    this.refreshSubscribers = [];
    subscribers.forEach((callback) => callback(token));
  }

  private handleAuthFailure(): void {
    this.clearTokens();
    // Redirect to login page
    if (
      typeof window !== "undefined" &&
      !window.location.pathname.includes("/login")
    ) {
      window.location.href = `/login?expired=true&redirect=${encodeURIComponent(window.location.pathname)}`;
    }
  }

  /**
   * Returns the in-memory access token.
   * Access tokens are never stored in localStorage — they live only in memory.
   */
  getAccessToken(): string | null {
    return this._accessToken;
  }

  /**
   * Select the storage backend for the refresh token.
   * Call this before setTokens() at login time based on the "Remember Me" choice.
   *   "local"   → localStorage  (survives new tabs and browser restarts)
   *   "session" → sessionStorage (cleared on tab close, not shared to new tabs)
   *
   * Also migrates any existing refresh token to the new storage so an in-progress
   * session is not lost when the type changes between refreshes.
   */
  setStorageType(type: StorageType): void {
    if (typeof window === "undefined") return;
    if (this._storageType === type) return;

    // Migrate existing token to new storage before switching.
    const existing = this._storage().getItem(REFRESH_TOKEN_KEY);
    this._storageType = type;
    if (existing) {
      this._storage().setItem(REFRESH_TOKEN_KEY, existing);
      // Remove from old storage (opposite of new storage).
      const oldStorage = type === "local" ? sessionStorage : localStorage;
      oldStorage.removeItem(REFRESH_TOKEN_KEY);
    }
  }

  /** Returns the currently configured storage (localStorage or sessionStorage). */
  private _storage(): Storage {
    return this._storageType === "local" ? localStorage : sessionStorage;
  }

  /**
   * Returns the persisted refresh token from the configured storage.
   * See the module-level security note for the tradeoff rationale.
   */
  getRefreshToken(): string | null {
    if (typeof window === "undefined") return null;
    // Check both storages so the token is found regardless of which tab set it.
    return localStorage.getItem(REFRESH_TOKEN_KEY) ?? sessionStorage.getItem(REFRESH_TOKEN_KEY);
  }

  /**
   * Store tokens after a successful login or token refresh.
   * - accessToken is kept in memory only (never written to localStorage).
   * - refreshToken is persisted to the configured storage (localStorage or sessionStorage).
   */
  setTokens(accessToken: string, refreshToken: string): void {
    this._accessToken = accessToken;
    if (typeof window !== "undefined") {
      this._storage().setItem(REFRESH_TOKEN_KEY, refreshToken);
    }
  }

  /**
   * Clear all stored tokens on logout or auth failure.
   * Wipes both the in-memory access token and the persisted refresh token from
   * both storages (belt-and-suspenders, since the type may have changed).
   */
  clearTokens(): void {
    this._accessToken = null;
    if (typeof window !== "undefined") {
      localStorage.removeItem(REFRESH_TOKEN_KEY);
      sessionStorage.removeItem(REFRESH_TOKEN_KEY);
    }
  }

  /**
   * Returns true when a refresh token is present, indicating the session
   * may still be resumable (the access token will be refreshed on next request).
   * Checks the refresh token rather than the access token because access tokens
   * are not persisted and will be absent after a page reload.
   */
  hasValidToken(): boolean {
    return !!this.getRefreshToken();
  }

  /**
   * Register a callback that is invoked whenever the iamClient internally
   * refreshes the access token (i.e. via the 401 response interceptor).
   * The auth store uses this to keep its reactive `accessToken` ref in sync
   * without requiring a direct dependency on the iamClient's private state.
   *
   * Pass `null` to deregister the callback (e.g. on logout).
   */
  setAccessTokenCallback(
    callback: ((accessToken: string) => void) | null,
  ): void {
    this._onTokenRefreshed = callback;
  }

  async get<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    const response = await this.client.get<T>(url, config);
    return response.data;
  }

  async post<T>(
    url: string,
    data?: unknown,
    config?: AxiosRequestConfig,
  ): Promise<T> {
    const response = await this.client.post<T>(url, data, config);
    return response.data;
  }

  async put<T>(
    url: string,
    data?: unknown,
    config?: AxiosRequestConfig,
  ): Promise<T> {
    const response = await this.client.put<T>(url, data, config);
    return response.data;
  }

  async patch<T>(
    url: string,
    data?: unknown,
    config?: AxiosRequestConfig,
  ): Promise<T> {
    const response = await this.client.patch<T>(url, data, config);
    return response.data;
  }

  async delete<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    const response = await this.client.delete<T>(url, config);
    return response.data;
  }
}

export const iamClient = new IamClient();
export default iamClient;
