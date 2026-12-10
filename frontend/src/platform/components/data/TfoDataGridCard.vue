<script setup lang="ts">
/**
 * TfoDataGridCard — the STANDARD TFO grid-view card.
 *
 * Single source of truth for every "grid view" of a datatable (the `#grid-item`
 * slot of `TfoDataTable`, and hand-rolled dashboard-style card grids). Renders:
 *   • Header  — tinted icon tile + title caption, a bottom divider, and a
 *               top-right overflow (⋮) dropdown built from `actions`.
 *   • Body    — a media area (`#media` slot, else a built-in `sparkline`),
 *               a `description` caption and/or a `TfoKeyValueColor` table from
 *               `rows`, and `tags` rendered as `TfoBadge` pills.
 *   • Footer  — an upper divider + "additional info" from `footerInfo` and/or
 *               a `#footer` slot.
 * The whole card is clickable (emits `card-click`).
 *
 * All user-facing copy comes from the caller via props (i18n by caller); this
 * component hardcodes no strings.
 */
import { computed, h } from 'vue'
import { NDropdown } from 'naive-ui'
import TfoIcon from '@/platform/components/icons/TfoIcon.vue'
import TfoBadge from '@/platform/components/badges/TfoBadge.vue'
import TfoKeyValueColor, {
  type ColorKeyValueRow,
} from '@/platform/components/tables/TfoKeyValueColor.vue'

export interface GridCardAction {
  /** Unique action key emitted via `@action`. */
  key: string
  /** Localized label. */
  label: string
  /** Optional leading carbon icon. */
  icon?: string
  /** Renders in the danger color, preceded by a dashed divider. */
  danger?: boolean
  /** Disables the menu item. */
  disabled?: boolean
}

export interface GridCardFooterInfo {
  /** Optional leading carbon icon. */
  icon?: string
  /** Localized info text. */
  text: string
}

interface Props {
  /** Header leading icon (carbon:* name). */
  icon?: string
  /** Custom tint color for the icon tile (icon color + 10% background). Defaults to brand blue. */
  iconColor?: string
  /** Header title caption. */
  title?: string
  /** Overflow (⋮) menu actions. Empty → no menu button. */
  actions?: GridCardAction[]
  /** Built-in sparkline bar heights (0–100). Ignored when `#media` slot is used. */
  sparkline?: number[]
  /** Body caption text. */
  description?: string
  /** Key-value rows rendered via TfoKeyValueColor. */
  rows?: ColorKeyValueRow[]
  /** Tag pills. */
  tags?: string[]
  /** Footer "additional info" chips. */
  footerInfo?: GridCardFooterInfo[]
  /** The row/entity this card represents (echoed back in `@action`). */
  row?: unknown
  /** Whole-card click affordance (cursor + hover). */
  clickable?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  icon: 'carbon:document',
  iconColor: '',
  title: '',
  actions: () => [],
  sparkline: () => [],
  description: '',
  rows: () => [],
  tags: () => [],
  footerInfo: () => [],
  row: undefined,
  clickable: true,
})

const emit = defineEmits<{
  (e: 'action', key: string, row?: unknown): void
  (e: 'card-click', row?: unknown): void
}>()

const enabledActions = computed(() => props.actions ?? [])
const hasActions = computed(() => enabledActions.value.length > 0)

// Build NDropdown options, inserting a dashed divider before the first danger item.
const menuOptions = computed(() => {
  const out: Array<Record<string, unknown>> = []
  let dividerInserted = false
  enabledActions.value.forEach((a, i) => {
    if (a.danger && !dividerInserted) {
      out.push({ type: 'divider', key: `__div_${i}` })
      dividerInserted = true
    }
    out.push({
      key: a.key,
      label: a.label,
      disabled: a.disabled,
      icon: a.icon ? () => h(TfoIcon, { icon: a.icon as string }) : undefined,
      props: a.danger ? { class: 'tfo-action-menu-item--danger' } : undefined,
    })
  })
  return out
})

function onSelect(key: string) {
  emit('action', key, props.row)
}

function onCardClick() {
  if (props.clickable) emit('card-click', props.row)
}

const showSparkline = computed(
  () => props.sparkline && props.sparkline.length > 0,
)

// Optional custom tint for the icon tile (icon color + translucent background).
const iconTileStyle = computed(() =>
  props.iconColor
    ? { color: props.iconColor, background: `${props.iconColor}1a` }
    : undefined,
)
</script>

<template>
  <div
    class="tfo-grid-card"
    :class="{ 'is-clickable': clickable }"
    @click="onCardClick"
  >
    <!-- Header -->
    <div class="tfo-grid-card__head">
      <div class="tfo-grid-card__head-lead">
        <div
          class="tfo-grid-card__icon"
          :style="iconTileStyle"
        >
          <TfoIcon :icon="icon" />
        </div>
        <span
          v-if="title"
          class="tfo-grid-card__title"
        >{{ title }}</span>
      </div>

      <n-dropdown
        v-if="hasActions"
        trigger="click"
        :options="menuOptions"
        @select="onSelect"
      >
        <button
          type="button"
          class="tfo-grid-card__menu-btn"
          @click.stop
        >
          <TfoIcon icon="carbon:overflow-menu-vertical" />
        </button>
      </n-dropdown>
    </div>

    <!-- Body -->
    <div class="tfo-grid-card__body">
      <!-- Media -->
      <div
        v-if="$slots.media || showSparkline"
        class="tfo-grid-card__media"
      >
        <slot name="media">
          <div class="tfo-grid-card__sparkline">
            <div
              v-for="(barHeight, i) in sparkline"
              :key="i"
              class="tfo-grid-card__spark-bar"
              :class="i % 2 === 0 ? 'is-primary' : 'is-secondary'"
              :style="{ height: `${barHeight}%` }"
            />
          </div>
        </slot>
      </div>

      <!-- Description -->
      <div
        v-if="$slots.description || description"
        class="tfo-grid-card__desc"
      >
        <slot name="description">
          <p class="tfo-grid-card__desc-text">
            {{ description }}
          </p>
        </slot>
      </div>

      <!-- Key-value rows -->
      <TfoKeyValueColor
        v-if="rows && rows.length > 0"
        :rows="rows"
      >
        <template
          v-for="(_, name) in $slots"
          :key="name"
          #[name]="slotProps"
        >
          <slot
            :name="name"
            v-bind="slotProps"
          />
        </template>
      </TfoKeyValueColor>

      <!-- Tags -->
      <div
        v-if="$slots.tags || (tags && tags.length > 0)"
        class="tfo-grid-card__tags"
      >
        <slot name="tags">
          <TfoBadge
            v-for="tag in tags"
            :key="tag"
            variant="info"
          >
            {{ tag }}
          </TfoBadge>
        </slot>
      </div>
    </div>

    <!-- Footer -->
    <div
      v-if="$slots.footer || (footerInfo && footerInfo.length > 0)"
      class="tfo-grid-card__foot"
    >
      <slot name="footer">
        <span
          v-for="(info, i) in footerInfo"
          :key="i"
          class="tfo-grid-card__foot-item"
        >
          <TfoIcon
            v-if="info.icon"
            :icon="info.icon"
          />
          {{ info.text }}
        </span>
      </slot>
    </div>
  </div>
</template>

<style scoped lang="scss" src="@/platform/styles/components/_tfo-data-grid-card.scss"></style>
