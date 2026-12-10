import { describe, it, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import TfoSsoButton from '../TfoSsoButton.vue'

describe('TfoSsoButton', () => {
  // ---------------------------------------------------------------------------
  // Auth0 provider
  // ---------------------------------------------------------------------------
  describe('provider="auth0"', () => {
    it('renders "Auth0" label text', () => {
      const wrapper = mount(TfoSsoButton, { props: { provider: 'auth0' } })
      expect(wrapper.find('.auth-sso-btn__label').text()).toBe('Auth0')
    })

    it('renders the auth0 shield icon (orange fill path present)', () => {
      const wrapper = mount(TfoSsoButton, { props: { provider: 'auth0' } })
      // The auth0 SVG is the only one with fill="#EB5424"
      const paths = wrapper.findAll('path')
      const orange = paths.find((p) => p.attributes('fill') === '#EB5424')
      expect(orange).toBeDefined()
    })

    it('does not render the google, microsoft, or github SVG paths', () => {
      const wrapper = mount(TfoSsoButton, { props: { provider: 'auth0' } })
      // Google uses #4285F4, Microsoft uses #F25022, GitHub uses .github-icon class
      const allFills = wrapper
        .findAll('path')
        .map((p) => p.attributes('fill') ?? '')
      expect(allFills).not.toContain('#4285F4')
      expect(allFills).not.toContain('#F25022')
      expect(wrapper.find('.github-icon').exists()).toBe(false)
    })

    it('emits a native click event when clicked', async () => {
      const onClick = vi.fn()
      const wrapper = mount(TfoSsoButton, {
        props: { provider: 'auth0' },
        attrs: { onClick },
      })
      await wrapper.find('button').trigger('click')
      expect(onClick).toHaveBeenCalledOnce()
    })
  })

  // ---------------------------------------------------------------------------
  // disabled attribute prevents click
  // ---------------------------------------------------------------------------
  describe('disabled=true', () => {
    it('does not fire the click handler when the button is disabled', async () => {
      const onClick = vi.fn()
      const wrapper = mount(TfoSsoButton, {
        props: { provider: 'auth0' },
        attrs: { disabled: true, onClick },
      })
      await wrapper.find('button').trigger('click')
      expect(onClick).not.toHaveBeenCalled()
    })
  })

  // ---------------------------------------------------------------------------
  // All 4 providers render correctly
  // ---------------------------------------------------------------------------
  describe('all providers render correctly', () => {
    it('google — renders "Google" label and 4-color G paths', () => {
      const wrapper = mount(TfoSsoButton, { props: { provider: 'google' } })
      expect(wrapper.find('.auth-sso-btn__label').text()).toBe('Google')
      const fills = wrapper.findAll('path').map((p) => p.attributes('fill') ?? '')
      expect(fills).toContain('#4285F4')
      expect(fills).toContain('#34A853')
      expect(fills).toContain('#FBBC05')
      expect(fills).toContain('#EA4335')
    })

    it('microsoft — renders "Microsoft" label and 4-square paths', () => {
      const wrapper = mount(TfoSsoButton, { props: { provider: 'microsoft' } })
      expect(wrapper.find('.auth-sso-btn__label').text()).toBe('Microsoft')
      const fills = wrapper.findAll('path').map((p) => p.attributes('fill') ?? '')
      expect(fills).toContain('#F25022')
      expect(fills).toContain('#7FBA00')
      expect(fills).toContain('#00A4EF')
      expect(fills).toContain('#FFB900')
    })

    it('github — renders "GitHub" label and the github-icon SVG class', () => {
      const wrapper = mount(TfoSsoButton, { props: { provider: 'github' } })
      expect(wrapper.find('.auth-sso-btn__label').text()).toBe('GitHub')
      expect(wrapper.find('.github-icon').exists()).toBe(true)
    })

    it('auth0 — renders "Auth0" label and the orange shield path', () => {
      const wrapper = mount(TfoSsoButton, { props: { provider: 'auth0' } })
      expect(wrapper.find('.auth-sso-btn__label').text()).toBe('Auth0')
      const fills = wrapper.findAll('path').map((p) => p.attributes('fill') ?? '')
      expect(fills).toContain('#EB5424')
    })

    it('respects a custom label prop for every provider', () => {
      const cases: Array<{ provider: 'google' | 'microsoft' | 'github' | 'auth0'; label: string }> = [
        { provider: 'google', label: 'Sign in with Google' },
        { provider: 'microsoft', label: 'Continue with Microsoft' },
        { provider: 'github', label: 'Login via GitHub' },
        { provider: 'auth0', label: 'Use Auth0' },
      ]
      for (const { provider, label } of cases) {
        const wrapper = mount(TfoSsoButton, { props: { provider, label } })
        expect(wrapper.find('.auth-sso-btn__label').text()).toBe(label)
      }
    })
  })

  // ---------------------------------------------------------------------------
  // Button semantics
  // ---------------------------------------------------------------------------
  describe('button element', () => {
    it('renders a <button type="button"> element', () => {
      const wrapper = mount(TfoSsoButton, { props: { provider: 'auth0' } })
      const btn = wrapper.find('button')
      expect(btn.exists()).toBe(true)
      expect(btn.attributes('type')).toBe('button')
    })

    it('has the auth-sso-btn CSS class', () => {
      const wrapper = mount(TfoSsoButton, { props: { provider: 'auth0' } })
      expect(wrapper.find('button').classes()).toContain('auth-sso-btn')
    })
  })
})
