<script setup lang="ts">
import { useRouter } from "vue-router";
import { Icon } from "@iconify/vue";

interface Props {
  code: string | number;
  title: string;
  description: string;
  icon?: string;
  gradient?: string;
}

const DEFAULT_GRADIENT = "linear-gradient(135deg, #3b82f6 0%, #8b5cf6 100%)";

const props = withDefaults(defineProps<Props>(), {
  icon: "carbon:warning-alt",
  gradient: DEFAULT_GRADIENT,
});

// Only accept a CSS gradient() expression for the headline fill. If `gradient`
// is ever wired to external/URL data, any non-gradient value falls back to the
// default, so a raw user string can never be injected into the inline style.
const safeGradient = computed(() =>
  /^(?:linear|radial|conic)-gradient\(/.test((props.gradient ?? "").trim())
    ? props.gradient
    : DEFAULT_GRADIENT,
);

const router = useRouter();

function goHome() {
  router.push("/");
}

function goBack() {
  router.back();
}
</script>

<template>
  <div class="error-page">
    <div class="error-content">
      <div class="error-icon">
        <Icon :icon="props.icon" />
      </div>
      <h1
        class="error-code"
        :style="{ background: safeGradient }"
      >
        {{ props.code }}
      </h1>
      <h2 class="error-title">
        {{ props.title }}
      </h2>
      <p class="error-description">
        {{ props.description }}
      </p>
      <div class="error-actions">
        <n-button @click="goBack">
          <template #icon>
            <Icon icon="carbon:arrow-left" />
          </template>
          Go Back
        </n-button>
        <n-button
          type="primary"
          @click="goHome"
        >
          <template #icon>
            <Icon icon="carbon:home" />
          </template>
          Go to Home
        </n-button>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/error/ErrorPage.scss"></style>
