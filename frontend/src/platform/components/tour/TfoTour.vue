<script setup lang="ts">
// TfoTour — minimal guided-tour overlay. Reads steps from the tour store.
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useTourStore } from '@/platform/stores/tour'

const tourStore = useTourStore()
const { active, current, isFirst, isLast, progress } = storeToRefs(tourStore)

const stepNumber = computed(() => tourStore.step + 1)
const totalSteps = computed(() => tourStore.steps.length)
</script>

<template>
  <Teleport to="body">
    <Transition name="tfo-tour">
      <div v-if="active && current" class="tfo-tour">
        <div class="tfo-tour__card">
          <div class="tfo-tour__head">
            <span class="tfo-tour__badge">Step {{ stepNumber }} of {{ totalSteps }}</span>
            <button class="tfo-tour__skip" @click="tourStore.skip">Skip</button>
          </div>
          <div class="tfo-tour__title">{{ current.title }}</div>
          <p class="tfo-tour__body">{{ current.body }}</p>
          <div class="tfo-tour__progress">
            <div class="bar" :style="{ width: progress + '%' }" />
          </div>
          <div class="tfo-tour__foot">
            <button v-if="!isFirst" class="tfo-btn is-ghost is-sm" @click="tourStore.back">
              <TfoIcon icon="carbon:arrow-left" :size="14" /> Back
            </button>
            <button
              v-if="!isLast"
              class="tfo-btn is-primary is-sm"
              style="margin-left: auto"
              @click="tourStore.next"
            >
              Next <TfoIcon icon="carbon:arrow-right" :size="14" />
            </button>
            <button
              v-else
              class="tfo-btn is-primary is-sm"
              style="margin-left: auto"
              @click="tourStore.skip"
            >
              <TfoIcon icon="carbon:checkmark" :size="14" /> Done
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped src="@/platform/styles/components/_tfo-tour.scss"></style>
