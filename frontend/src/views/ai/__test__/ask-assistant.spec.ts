/**
 * Unit tests: AI → Ask TFO-Assistant page
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createRouter, createMemoryHistory } from 'vue-router';

// ── Module-level mocks (must be before component imports) ──────────────────────

vi.mock('@/config', () => ({ default: { useMock: false }, config: { useMock: false } }));
vi.mock('@/api/llm', () => ({ llmApi: {} }));
vi.mock('naive-ui', async (importOriginal) => {
  const original = await importOriginal<typeof import('naive-ui')>();
  return {
    ...original,
    useMessage: () => ({ error: vi.fn(), success: vi.fn(), warning: vi.fn(), info: vi.fn() }),
    useDialog: () => ({ warning: vi.fn() }),
  };
});

// Static import after mocks
import AskAssistant from '@/views/ai/ask-assistant/index.vue';

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeRouter() {
  return createRouter({ history: createMemoryHistory(), routes: [{ path: '/', component: { template: '<div/>' } }] });
}

const globalStubs = {
  TfoPageHeader: { template: '<div class="tfo-page-header"/>', props: ['title', 'subtitle', 'icon'] },
  TfoCard: { template: '<div class="tfo-card"><slot/></div>' },
  ChatSurface: { template: '<div class="chat-surface"/>' },
  ContextTagPicker: { template: '<div class="context-tag-picker"/>', props: ['modelValue'], emits: ['update:modelValue'] },
};

async function mountPage() {
  const pinia = createPinia();
  setActivePinia(pinia);
  const router = makeRouter();
  await router.push('/');
  return mount(AskAssistant, { global: { plugins: [pinia, router], stubs: globalStubs } });
}

// ── Tests ──────────────────────────────────────────────────────────────────────

describe('Ask TFO-Assistant page', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('mounts without throwing', async () => {
    const wrapper = await mountPage();
    expect(wrapper.exists()).toBe(true);
  });

  it('renders TfoPageHeader', async () => {
    const wrapper = await mountPage();
    expect(wrapper.find('.tfo-page-header').exists()).toBe(true);
  });

  it('renders TfoCard container', async () => {
    const wrapper = await mountPage();
    expect(wrapper.find('.tfo-card').exists()).toBe(true);
  });

  it('renders ContextTagPicker', async () => {
    const wrapper = await mountPage();
    expect(wrapper.find('.context-tag-picker').exists()).toBe(true);
  });

  it('renders ChatSurface', async () => {
    const wrapper = await mountPage();
    expect(wrapper.find('.chat-surface').exists()).toBe(true);
  });

  it('has correct root class', async () => {
    const wrapper = await mountPage();
    expect(wrapper.find('.ask-assistant').exists()).toBe(true);
  });

  it('seeds primary context to dashboard on mount when no contexts selected', async () => {
    const pinia = createPinia();
    setActivePinia(pinia);
    const { useLLMStore } = await import('@/store');
    const store = useLLMStore();
    const spy = vi.spyOn(store, 'setContext').mockImplementation(() => {});
    const router = makeRouter();
    await router.push('/');
    mount(AskAssistant, { global: { plugins: [pinia, router], stubs: globalStubs } });
    await flushPromises();
    expect(spy).toHaveBeenCalledWith('dashboard');
    spy.mockRestore();
  });
});
