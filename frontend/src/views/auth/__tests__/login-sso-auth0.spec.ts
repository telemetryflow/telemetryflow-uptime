/**
 * Tests: Auth0 SSO button behaviour in login.vue
 *
 * Covers:
 *  - Conditional rendering based on ssoConfig.auth0
 *  - hasAnySSOEnabled computed with only auth0 enabled
 *  - handleSSOLogin('auth0') delegates to ssoApi.initiateSSO with correct providerId
 *  - ssoLoading intermediate state while SSO is in-flight
 *  - ssoError banner on SSO failure
 *  - Auth0 button disabled state while loading
 */

import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { nextTick } from 'vue'
import { setActivePinia, createPinia } from 'pinia'

// ─── Hoisted shared mutable state ─────────────────────────────────────────────
// vi.hoisted() runs before any imports/mocks, making these values available
// inside vi.mock() factory functions.
const { ssoConfigState, mockInitiateSSO } = vi.hoisted(() => ({
  ssoConfigState: {
    google: false,
    github: false,
    microsoft: false,
    auth0: false,
  },
  mockInitiateSSO: vi.fn(),
}))

// ─── Module mocks ─────────────────────────────────────────────────────────────
vi.mock('@/store', () => ({
  useAuthStore: () => ({
    isLoading: false,
    loginError: null,
    isMfaRequired: false,
    mfaSession: null,
    clearError: vi.fn(),
    login: vi.fn().mockResolvedValue(false),
  }),
}))

vi.mock('@/config', () => ({
  config: { useMock: false, isProduction: true },
  ssoConfig: ssoConfigState,
}))

vi.mock('@/api/auth', () => ({
  AVAILABLE_USERS: [],
  DEFAULT_USERS: {
    administrator: {
      email: 'admin@test.com',
      password: 'pass',
      tier: 2,
      description: 'Admin',
    },
    demo: {
      email: 'demo@test.com',
      password: 'pass',
      tier: 5,
      description: 'Demo',
    },
  },
}))

vi.mock('@/api/sso', () => ({
  ssoApi: { initiateSSO: mockInitiateSSO },
}))

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: vi.fn() }),
  useRoute: () => ({ query: {} }),
  RouterLink: { template: '<a><slot /></a>' },
}))

vi.mock('vue-i18n', () => ({
  // Mimic real t(): echo the key AND any interpolation params, so code paths
  // that rely on interpolated values (e.g. the SSO fallback message that embeds
  // the provider name) still surface those values in the rendered output.
  useI18n: () => ({
    t: (key: string, params?: Record<string, unknown>) =>
      params ? `${key} ${Object.values(params).join(' ')}` : key,
  }),
}))

// ─── Component stubs ──────────────────────────────────────────────────────────
// AuthLayout: thin passthrough so the form slot renders.
const AuthLayoutStub = {
  name: 'AuthLayout',
  template: '<div class="auth-layout-stub"><slot /></div>',
}

// TfoSsoButton: exposes provider via data-provider so we can query it.
// 'click' is NOT in emits so Vue's inheritAttrs applies the parent's @click
// listener to the root element — matching the real component's fallthrough.
const TfoSsoButtonStub = {
  name: 'TfoSsoButton',
  props: ['provider', 'disabled'],
  template:
    '<button type="button" :data-provider="provider" :disabled="disabled || undefined">{{ provider }}</button>',
}

const TfoIconStub = {
  name: 'TfoIcon',
  props: ['icon', 'size'],
  template: '<span class="tfo-icon-stub" />',
}

const TfoInputStub = {
  name: 'TfoInput',
  props: ['modelValue', 'type', 'placeholder', 'disabled', 'id', 'icon', 'autocomplete', 'required'],
  emits: ['update:modelValue', 'submit'],
  template:
    '<input :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)" />',
}

// ─── LoginView import (cached; mocks are in place before this resolves) ───────
let LoginView: any

beforeAll(async () => {
  LoginView = (await import('../login.vue')).default
})

// ─── Helpers ──────────────────────────────────────────────────────────────────
function mountLogin() {
  return mount(LoginView, {
    global: {
      stubs: {
        AuthLayout: AuthLayoutStub,
        TfoSsoButton: TfoSsoButtonStub,
        TfoIcon: TfoIconStub,
        TfoInput: TfoInputStub,
        RouterLink: { template: '<a><slot /></a>' },
      },
    },
  })
}

function auth0Button(wrapper: ReturnType<typeof mountLogin>) {
  return wrapper.find('[data-provider="auth0"]')
}

// ─── Suite ────────────────────────────────────────────────────────────────────
describe('login.vue — Auth0 SSO button', () => {
  beforeEach(() => {
    setActivePinia(createPinia())

    // Reset ssoConfig before every test (all disabled by default)
    ssoConfigState.google = false
    ssoConfigState.github = false
    ssoConfigState.microsoft = false
    ssoConfigState.auth0 = false

    mockInitiateSSO.mockReset()

    // Prevent happy-dom/jsdom from navigating on window.location.href assignment
    Object.defineProperty(window, 'location', {
      writable: true,
      configurable: true,
      value: { href: '', origin: 'http://localhost' },
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  // ── 1. Conditional rendering: auth0 = true ──────────────────────────────────
  it('renders the Auth0 TfoSsoButton when ssoConfig.auth0 is true', () => {
    ssoConfigState.auth0 = true

    const wrapper = mountLogin()

    expect(auth0Button(wrapper).exists()).toBe(true)
  })

  // ── 2. Conditional rendering: auth0 = false ─────────────────────────────────
  it('does NOT render the Auth0 TfoSsoButton when ssoConfig.auth0 is false', () => {
    ssoConfigState.auth0 = false

    const wrapper = mountLogin()

    expect(auth0Button(wrapper).exists()).toBe(false)
  })

  // ── 3. hasAnySSOEnabled with only auth0 ─────────────────────────────────────
  it('shows the SSO section when only ssoConfig.auth0 is true (hasAnySSOEnabled)', () => {
    ssoConfigState.auth0 = true
    // all others remain false

    const wrapper = mountLogin()

    // The SSO section is wrapped in v-if="hasAnySSOEnabled"
    expect(wrapper.find('.auth__sso').exists()).toBe(true)
  })

  it('hides the SSO section when all providers are disabled', () => {
    // all remain false

    const wrapper = mountLogin()

    expect(wrapper.find('.auth__sso').exists()).toBe(false)
  })

  // ── 4. handleSSOLogin calls initiateSSO with providerId 'sso-auth0' ─────────
  it('calls ssoApi.initiateSSO with providerId "sso-auth0" when Auth0 button is clicked', async () => {
    ssoConfigState.auth0 = true
    mockInitiateSSO.mockResolvedValue({
      authorizationUrl: 'https://auth0.example.com/authorize?state=x',
      state: 'x',
      nonce: 'n',
      expiresAt: Date.now() + 60_000,
    })

    const wrapper = mountLogin()
    await auth0Button(wrapper).trigger('click')
    await flushPromises()

    expect(mockInitiateSSO).toHaveBeenCalledOnce()
    expect(mockInitiateSSO).toHaveBeenCalledWith(
      expect.objectContaining({
        providerId: 'sso-auth0',
        redirectUrl: expect.stringContaining('/auth/sso/callback'),
      }),
    )
  })

  // ── 5. ssoLoading is set to 'auth0' while SSO is in-flight ──────────────────
  it('sets ssoLoading to "auth0" immediately after the Auth0 button is clicked', async () => {
    ssoConfigState.auth0 = true

    // Never-resolving promise keeps the component in the loading state
    mockInitiateSSO.mockReturnValue(new Promise<never>(() => undefined))

    const wrapper = mountLogin()

    // Before click the button should be enabled
    expect(auth0Button(wrapper).attributes('disabled')).toBeUndefined()

    await auth0Button(wrapper).trigger('click')
    await nextTick()

    // The :disabled binding is ssoLoading === 'auth0', which is now true
    expect(auth0Button(wrapper).attributes('disabled')).toBeDefined()
  })

  // ── 6. ssoError banner appears when initiateSSO rejects ─────────────────────
  it('shows the ssoError status banner when Auth0 SSO initiation fails', async () => {
    ssoConfigState.auth0 = true
    mockInitiateSSO.mockRejectedValue({ message: 'Auth0 connection refused' })

    const wrapper = mountLogin()
    await auth0Button(wrapper).trigger('click')
    await flushPromises()

    // The SSO error banner uses class="status-banner is-error" and role="alert"
    const errorBanners = wrapper.findAll('.status-banner.is-error')
    expect(errorBanners.length).toBeGreaterThan(0)

    const texts = errorBanners.map((el) => el.text())
    expect(texts.some((t) => t.includes('Auth0 connection refused'))).toBe(true)
  })

  it('shows a fallback error message when Auth0 SSO rejects without a message', async () => {
    ssoConfigState.auth0 = true
    mockInitiateSSO.mockRejectedValue({})

    const wrapper = mountLogin()
    await auth0Button(wrapper).trigger('click')
    await flushPromises()

    const errorBanners = wrapper.findAll('.status-banner.is-error')
    const texts = errorBanners.map((el) => el.text())
    expect(texts.some((t) => t.includes('auth0'))).toBe(true)
  })

  // ── 7. Auth0 button disabled while ssoLoading === 'auth0' ───────────────────
  it('disables the Auth0 button while the SSO request is in-flight', async () => {
    ssoConfigState.auth0 = true
    mockInitiateSSO.mockReturnValue(new Promise<never>(() => undefined))

    const wrapper = mountLogin()

    // Trigger SSO
    await auth0Button(wrapper).trigger('click')
    await nextTick()

    // :disabled="ssoLoading === 'auth0'" should be truthy
    const btn = auth0Button(wrapper)
    expect(btn.attributes('disabled')).toBeDefined()
  })

  it('re-enables the Auth0 button after SSO initiation fails', async () => {
    ssoConfigState.auth0 = true
    mockInitiateSSO.mockRejectedValue({ message: 'timeout' })

    const wrapper = mountLogin()
    await auth0Button(wrapper).trigger('click')
    await flushPromises()

    // ssoLoading is reset to null on error, so button should be enabled again
    expect(auth0Button(wrapper).attributes('disabled')).toBeUndefined()
  })

  // ── Other SSO providers not clicked by accident ──────────────────────────────
  it('does not affect other SSO buttons when the Auth0 button is clicked', async () => {
    ssoConfigState.google = true
    ssoConfigState.auth0 = true
    mockInitiateSSO.mockReturnValue(new Promise<never>(() => undefined))

    const wrapper = mountLogin()

    await auth0Button(wrapper).trigger('click')
    await nextTick()

    // Google button must stay enabled (ssoLoading === 'auth0', not 'google')
    const googleBtn = wrapper.find('[data-provider="google"]')
    expect(googleBtn.exists()).toBe(true)
    expect(googleBtn.attributes('disabled')).toBeUndefined()
  })
})
