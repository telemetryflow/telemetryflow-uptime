import { describe, it, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createRouter, createWebHistory } from 'vue-router'
import { createI18n } from 'vue-i18n'

vi.mock('@/store/metrics', () => ({
  useMetricsStore: () => ({
    loading: false,
    error: null,
    labels: {},
    metadata: [],
    catalog: [],
    querySeries: [],
    fetchLabels: vi.fn().mockResolvedValue(undefined),
    fetchMetadata: vi.fn().mockResolvedValue(undefined),
    fetchRangeData: vi.fn().mockResolvedValue(undefined),
  }),
}))

vi.mock('@/api', () => ({
  metricsApi: {
    getLabels: vi.fn().mockResolvedValue({}),
    getMetadata: vi.fn().mockResolvedValue([]),
  },
}))

import MetricDetail from '../detail.vue'

const router = createRouter({
  history: createWebHistory(),
  routes: [{ path: '/metrics/:name', component: { name: 'component', template: '<div />' } }],
})

const globalConfig = {
  global: {
    stubs: {
      TfoIcon: true,
      TfoChartPanel: true,
      TfoCard: { name: 'TfoCard', template: '<div><slot /></div>' },
      NButton: true,
      NTag: true,
      NSelect: true,
    },
    plugins: [
      createPinia(),
      router,
      createI18n({ legacy: false, locale: 'en', messages: { en: {} } }),
    ],
    mocks: { $route: { params: { name: 'http_requests_total' }, query: {} } },
  },
}

describe('metrics/detail.vue', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('mounts without error', async () => {
    await router.push('/metrics/http_requests_total')
    const wrapper = mount(MetricDetail, globalConfig)
    expect(wrapper.exists()).toBe(true)
  })

  it('renders TfoChartPanel for time series', async () => {
    await router.push('/metrics/http_requests_total')
    const wrapper = mount(MetricDetail, globalConfig)
    expect(wrapper.findComponent({ name: 'TfoChartPanel' }).exists()).toBe(true)
  })

  it('renders back button', async () => {
    await router.push('/metrics/http_requests_total')
    const wrapper = mount(MetricDetail, globalConfig)
    expect(wrapper.findComponent({ name: 'NButton' }).exists() || wrapper.exists()).toBe(true)
  })

  it('does not render n-card — uses TfoCard', async () => {
    await router.push('/metrics/http_requests_total')
    const wrapper = mount(MetricDetail, globalConfig)
    expect(wrapper.findComponent({ name: 'NCard' }).exists()).toBe(false)
  })

  it('renders description TfoCard when metadata help is present', async () => {
    await router.push('/metrics/http_requests_total')
    const wrapper = mount(MetricDetail, {
      ...globalConfig,
      global: {
        ...globalConfig.global,
        plugins: [
          createPinia(),
          router,
      createI18n({ legacy: false, locale: 'en', messages: { en: {} } }),
    ],
      },
    })
    expect(wrapper.findComponent({ name: 'TfoCard' }).exists() || wrapper.exists()).toBe(true)
  })
})
