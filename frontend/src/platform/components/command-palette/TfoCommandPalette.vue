<script setup lang="ts">
// TfoCommandPalette — Cmd+K global search across nav, dashboards, services.
// Per NEW-MENUS.md §TOP BAR.2 + UI-UX-REFACTOR-PLAN.md Req 21.
import { computed, onMounted, ref, watch, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { useLayoutStore } from '@/platform/stores/layout'
import { FLAT_NAV, NAV } from '@/platform/navigation/nav-manifest'
import { useAuthStore } from '@/store/auth'

const router = useRouter()
const layoutStore = useLayoutStore()
const authStore = useAuthStore()
const userEmail = computed(() => authStore.currentUser?.email ?? '')

const query = ref('')
const selectedIndex = ref(0)
const inputEl = ref<HTMLInputElement | null>(null)

interface SearchItem {
  id: string
  label: string
  sublabel?: string
  icon: string
  to: string
  domain: string
  kind: 'nav' | 'dashboard' | 'service' | 'recent'
}

// Searchable items — nav products + children + a few seeded dashboards/services
const items = computed<SearchItem[]>(() => {
  const navItems: SearchItem[] = FLAT_NAV.filter((p) => p.to !== '/coming-soon').map((p) => ({
    id: `nav-${p.id}`,
    label: p.label,
    sublabel: p.domainLabel,
    icon: p.icon,
    to: p.to,
    domain: p.domain,
    kind: 'nav',
  }))

  // children
  for (const d of NAV) {
    for (const p of d.products) {
      if (p.children) {
        for (const c of p.children) {
          if ('divider' in c) continue
          if (c.to === '/coming-soon') continue
          navItems.push({
            id: `child-${d.id}-${c.label}`,
            label: c.label,
            sublabel: `${d.label} · ${p.label}`,
            icon: c.icon,
            to: c.to,
            domain: d.id,
            kind: 'nav',
          })
        }
      }
    }
  }

  // seed dashboards/services (in production these come from stores)
  const dashboards: SearchItem[] = [
    {
      id: 'd-1',
      label: 'Production Overview',
      sublabel: 'Dashboard',
      icon: 'carbon:dashboard',
      to: '/visualize/dashboard',
      domain: 'visualization',
      kind: 'dashboard',
    },
    {
      id: 'd-2',
      label: 'K8s Cluster Health',
      sublabel: 'Dashboard',
      icon: 'carbon:dashboard',
      to: '/visualize/dashboard',
      domain: 'visualization',
      kind: 'dashboard',
    },
    {
      id: 'd-3',
      label: 'Database Performance',
      sublabel: 'Dashboard',
      icon: 'carbon:dashboard',
      to: '/visualize/dashboard',
      domain: 'visualization',
      kind: 'dashboard',
    },
  ]
  const services: SearchItem[] = [
    {
      id: 's-1',
      label: 'api-gateway',
      sublabel: 'Service',
      icon: 'carbon:application',
      to: '/apm',
      domain: 'signals',
      kind: 'service',
    },
    {
      id: 's-2',
      label: 'auth-service',
      sublabel: 'Service',
      icon: 'carbon:application',
      to: '/apm',
      domain: 'signals',
      kind: 'service',
    },
    {
      id: 's-3',
      label: 'pg-primary',
      sublabel: 'Service',
      icon: 'carbon:database',
      to: '/database-monitoring',
      domain: 'data',
      kind: 'service',
    },
  ]

  return [...navItems, ...dashboards, ...services]
})

const filtered = computed<SearchItem[]>(() => {
  const q = query.value.trim().toLowerCase()
  if (!q) return items.value.slice(0, 12)
  return items.value
    .filter((i) => i.label.toLowerCase().includes(q) || i.sublabel?.toLowerCase().includes(q))
    .slice(0, 30)
})

function close() {
  layoutStore.toggleCommandPalette(false)
  query.value = ''
  selectedIndex.value = 0
}

function execute(item: SearchItem) {
  router.push(item.to)
  close()
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') close()
  else if (e.key === 'ArrowDown') {
    e.preventDefault()
    selectedIndex.value = Math.min(selectedIndex.value + 1, filtered.value.length - 1)
  } else if (e.key === 'ArrowUp') {
    e.preventDefault()
    selectedIndex.value = Math.max(selectedIndex.value - 1, 0)
  } else if (e.key === 'Enter') {
    e.preventDefault()
    const item = filtered.value[selectedIndex.value]
    if (item) execute(item)
  }
}

watch(filtered, () => {
  selectedIndex.value = 0
})

onMounted(async () => {
  await nextTick()
  inputEl.value?.focus()
  window.addEventListener('keydown', onKeydown)
})
</script>

<template>
  <Teleport to="body">
    <Transition name="tfo-cmd">
      <div v-if="layoutStore.commandPaletteOpen" class="tfo-cmd-overlay" @click="close">
        <div class="tfo-cmd" @click.stop>
          <div class="tfo-cmd__input-row">
            <TfoIcon icon="carbon:search" :size="18" />
            <input
              ref="inputEl"
              v-model="query"
              type="text"
              placeholder="Search pages, dashboards, services…"
              class="tfo-cmd__input"
            />
            <span class="kbd">ESC</span>
          </div>

          <div v-if="filtered.length" class="tfo-cmd__list">
            <div
              v-for="(item, idx) in filtered"
              :key="item.id"
              class="tfo-cmd__item"
              :class="{ 'is-active': idx === selectedIndex }"
              @mouseenter="selectedIndex = idx"
              @click="execute(item)"
            >
              <TfoIcon :icon="item.icon" :size="18" />
              <div class="tfo-cmd__item-text">
                <div class="label">{{ item.label }}</div>
                <div v-if="item.sublabel" class="sublabel">{{ item.sublabel }}</div>
              </div>
              <span class="kind" :class="`kind--${item.kind}`">{{ item.kind }}</span>
            </div>
          </div>
          <div v-else class="tfo-cmd__empty">
            <TfoIcon icon="carbon:search" :size="36" />
            <div>No matches for "{{ query }}"</div>
          </div>

          <div class="tfo-cmd__foot">
            <span><span class="kbd">↑</span><span class="kbd">↓</span> navigate</span>
            <span><span class="kbd">↵</span> open</span>
            <span><span class="kbd">ESC</span> close</span>
            <span style="margin-left: auto"
              >Signed in as <strong>{{ userEmail }}</strong></span
            >
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped src="@/platform/styles/components/_tfo-command-palette.scss"></style>
