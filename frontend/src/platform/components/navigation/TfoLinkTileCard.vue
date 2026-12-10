<script setup lang="ts">
// TfoLinkTileCard — clickable feature/navigation tile: colored icon chip,
// title + status badge, description, and a muted meta line. Used by hub
// pages (e.g. Network Topology sources) to deep-link into features.
interface Props {
  title: string
  subtitle?: string
  description?: string
  icon: string
  /** Accent color for the icon chip + left border. */
  color?: string
  /** Small status pill next to the title (e.g. "Live", "Soon"). */
  badge?: string
  badgeType?: 'success' | 'warning' | 'info' | 'default'
  /** Muted footer meta line (e.g. data source). */
  meta?: string
  metaIcon?: string
}

withDefaults(defineProps<Props>(), {
  subtitle: '',
  description: '',
  color: 'var(--primary)',
  badge: '',
  badgeType: 'default',
  meta: '',
  metaIcon: 'carbon:data-base',
})

const emit = defineEmits<{ click: [] }>()
</script>

<template>
  <button
    type="button"
    class="tfo-link-tile"
    :style="{ '--tile-color': color }"
    @click="emit('click')"
  >
    <span class="tfo-link-tile__chip">
      <TfoIcon :icon="icon" :size="20" />
    </span>
    <span class="tfo-link-tile__content">
      <span class="tfo-link-tile__title-row">
        <span class="tfo-link-tile__title">{{ title }}</span>
        <span v-if="badge" class="tfo-link-tile__badge" :class="`is-${badgeType}`">{{ badge }}</span>
      </span>
      <span v-if="subtitle" class="tfo-link-tile__subtitle">{{ subtitle }}</span>
      <span v-if="description" class="tfo-link-tile__description">{{ description }}</span>
      <span v-if="meta" class="tfo-link-tile__meta">
        <TfoIcon :icon="metaIcon" :size="11" />
        <span>{{ meta }}</span>
      </span>
    </span>
    <span class="tfo-link-tile__arrow">
      <TfoIcon icon="carbon:arrow-right" :size="14" />
    </span>
  </button>
</template>

<style scoped src="@/platform/styles/components/_tfo-link-tile-card.scss"></style>
