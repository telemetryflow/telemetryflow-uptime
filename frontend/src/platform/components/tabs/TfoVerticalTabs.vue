<script setup lang="ts">
// TfoVerticalTabs — left-rail tab layout for settings/form pages and modal forms.
import { computed, ref } from 'vue'

interface Tab {
  key: string
  label: string
  icon?: string
}

interface Props {
  tabs: readonly Tab[]
  defaultTab?: string
  /** Optional per-tab helper text shown under the rail (key → description). */
  descriptions?: Record<string, string>
  /** Wrap the active panel in a bordered surface card (form-modal look). */
  boxed?: boolean
  /** Keys of tabs that are shown but not selectable (e.g. conditional tabs). */
  disabledTabs?: string[]
}

const props = withDefaults(defineProps<Props>(), {
  defaultTab: undefined,
  descriptions: undefined,
  boxed: false,
  disabledTabs: () => [],
})

// Optional two-way binding for the active tab. When a parent supplies
// `v-model`, it drives the active tab; otherwise an internal ref is used so
// existing (non-v-model) consumers keep working unchanged.
const model = defineModel<string | undefined>({ default: undefined })
const internal = ref(props.defaultTab ?? props.tabs[0]?.key ?? '')

const activeTab = computed<string>({
  get: () => model.value ?? internal.value,
  set: (v) => {
    internal.value = v
    model.value = v
  },
})

const isDisabled = (key: string) => props.disabledTabs.includes(key)

const selectTab = (key: string) => {
  if (isDisabled(key)) return
  activeTab.value = key
}

const activeDescription = computed(() => props.descriptions?.[activeTab.value] ?? '')
</script>

<template>
  <div
    class="tfo-vtabs"
    :class="{ 'is-boxed': boxed }"
  >
    <div class="tfo-vtabs__rail-wrap">
      <nav class="tfo-vtabs__rail">
        <button
          v-for="tab in tabs"
          :key="tab.key"
          class="tfo-vtabs__item"
          :class="{
            'is-active': activeTab === tab.key,
            'is-disabled': isDisabled(tab.key),
          }"
          :disabled="isDisabled(tab.key)"
          @click="selectTab(tab.key)"
        >
          <TfoIcon v-if="tab.icon" :icon="tab.icon" :size="boxed ? 20 : 15" />
          <span>{{ tab.label }}</span>
          <!-- Optional trailing content per rail item (e.g. a status dot). -->
          <slot name="rail-item-extra" :tab="tab" :active="activeTab === tab.key" />
        </button>
      </nav>
      <p
        v-if="activeDescription"
        class="tfo-vtabs__desc"
      >
        {{ activeDescription }}
      </p>
    </div>
    <div
      class="tfo-vtabs__panel"
      :class="{ 'is-boxed': boxed }"
    >
      <slot :name="activeTab" />
    </div>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/platform/components/tabs/TfoVerticalTabs.scss"></style>
