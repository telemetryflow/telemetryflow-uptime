<script setup lang="ts">
// TfoCard — section container with optional head/body/foot slots.
interface Props {
  title?: string
  icon?: string
  noPad?: boolean
}
const props = withDefaults(defineProps<Props>(), { noPad: false })
</script>

<template>
  <section class="tfo-card">
    <header v-if="title || $slots.head || $slots.title || $slots.actions" class="tfo-card__head">
      <TfoIcon v-if="icon" :icon="icon" :size="18" />
      <span v-if="title" class="title">{{ title }}</span>
      <slot name="title" />
      <div class="actions">
        <slot name="actions" />
      </div>
    </header>
    <div class="tfo-card__body" :class="{ 'is-flush': noPad }">
      <slot />
    </div>
    <footer v-if="$slots.foot" class="tfo-card__foot">
      <slot name="foot" />
    </footer>
  </section>
</template>

<style scoped src="@/platform/styles/components/_tfo-card.scss"></style>
