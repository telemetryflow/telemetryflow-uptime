<script setup lang="ts">
// TfoLoader — full-screen loader shown while the app boots.
import { ref, onMounted } from 'vue'

const visible = ref(true)

onMounted(() => {
  // Brief fade so users don't see a flash on hot-reload
  setTimeout(() => {
    visible.value = false
  }, 400)
})
</script>

<template>
  <Transition name="tfo-fade">
    <div v-if="visible" class="tfo-loader">
      <div class="spinner" />
    </div>
  </Transition>
</template>

<style scoped src="@/platform/styles/components/_tfo-loader.scss"></style>
