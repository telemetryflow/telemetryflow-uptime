<script setup lang="ts">
// TfoBadge — semantic badge. Also used as status badge via `status` prop.
import { computed } from 'vue'
type Variant = 'default' | 'success' | 'warning' | 'error' | 'info' | 'new'

interface Props {
  variant?: Variant
  status?: 'healthy' | 'degraded' | 'down' | 'maintenance' | 'unknown'
  icon?: string
  pulse?: boolean
}
const props = withDefaults(defineProps<Props>(), { variant: 'default' })

const statusMap: Record<NonNullable<Props['status']>, Variant> = {
  healthy: 'success',
  degraded: 'warning',
  down: 'error',
  maintenance: 'info',
  unknown: 'default',
}

const resolvedVariant = computed<Variant>(() =>
  props.status ? statusMap[props.status] : props.variant,
)
const variantClass = computed(() => `is-${resolvedVariant.value}`)
</script>

<template>
  <span class="tfo-badge" :class="[variantClass, { 'is-pulse': pulse }]">
    <TfoIcon v-if="icon" :icon="icon" :size="11" />
    <slot />
  </span>
</template>

<style scoped src="@/platform/styles/components/_tfo-badge.scss"></style>
