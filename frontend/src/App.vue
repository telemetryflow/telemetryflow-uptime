<script setup lang="ts">
import { computed, onMounted, onUnmounted } from 'vue'
import { storeToRefs } from 'pinia'
import {
  NConfigProvider,
  NMessageProvider,
  NNotificationProvider,
  NDialogProvider,
  NLoadingBarProvider,
  darkTheme,
} from 'naive-ui'
import { useRoute } from 'vue-router'
import { useLayoutStore } from '@/platform/stores/layout'
import { darkThemeOverrides, lightThemeOverrides } from '@/platform/styles/naive-theme'
import TfoLoader from '@/platform/components/loader/TfoLoader.vue'
import TfoCommandPalette from '@/platform/components/command-palette/TfoCommandPalette.vue'
import TfoTour from '@/platform/components/tour/TfoTour.vue'

const route = useRoute()
const layoutStore = useLayoutStore()
const { resolvedTheme, commandPaletteOpen } = storeToRefs(layoutStore)

const naiveTheme = computed(() => (resolvedTheme.value === 'dark' ? darkTheme : null))
const naiveOverrides = computed(() =>
  resolvedTheme.value === 'dark' ? darkThemeOverrides : lightThemeOverrides,
)

function onKeydown(e: KeyboardEvent) {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    layoutStore.toggleCommandPalette()
  }
}

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
})
onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <NConfigProvider :theme="naiveTheme" :theme-overrides="naiveOverrides">
    <NLoadingBarProvider>
      <NMessageProvider>
        <NNotificationProvider>
          <NDialogProvider>
            <TfoLoader />
            <RouterView />
            <TfoCommandPalette v-if="commandPaletteOpen" />
            <TfoTour v-if="route.meta.tourable" />
          </NDialogProvider>
        </NNotificationProvider>
      </NMessageProvider>
    </NLoadingBarProvider>
  </NConfigProvider>
</template>
