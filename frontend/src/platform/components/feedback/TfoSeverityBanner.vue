<script setup lang="ts">
// TfoSeverityBanner — commercial alert-strip: colored left border, icon,
// optional count, title/description, and an action slot on the right.
import { computed } from 'vue'

type Severity = 'critical' | 'warning' | 'info' | 'success'

interface Props {
  severity: Severity
  title: string
  description?: string
  count?: number
  icon?: string
}

const props = withDefaults(defineProps<Props>(), {
  description: '',
  count: undefined,
  icon: '',
})

const DEFAULT_ICONS: Record<Severity, string> = {
  critical: 'carbon:warning-hex',
  warning: 'carbon:warning-alt',
  info: 'carbon:information',
  success: 'carbon:checkmark-outline',
}

const resolvedIcon = computed(() => props.icon || DEFAULT_ICONS[props.severity])
</script>

<template>
  <div class="tfo-severity-banner" :class="`is-${severity}`" role="status">
    <span class="tfo-severity-banner__icon">
      <TfoIcon :icon="resolvedIcon" :size="18" />
    </span>
    <span v-if="count !== undefined" class="tfo-severity-banner__count">{{ count }}</span>
    <span class="tfo-severity-banner__text">
      <span class="tfo-severity-banner__title">{{ title }}</span>
      <span v-if="description" class="tfo-severity-banner__description">{{ description }}</span>
    </span>
    <span class="tfo-severity-banner__actions">
      <slot name="actions" />
    </span>
  </div>
</template>

<style scoped src="@/platform/styles/components/_tfo-severity-banner.scss"></style>
