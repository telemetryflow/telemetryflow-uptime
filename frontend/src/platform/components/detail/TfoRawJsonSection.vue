<script setup lang="ts">
// TfoRawJsonSection — the standard framed "Raw JSON" detail section.
// FULLY SELF-CONTAINED: its own frame, its own toggle (a ref + v-show, NOT
// n-collapse), its own line-numbered JSON render, and its own scoped styles.
// It depends on NO global `.section` / `.json-*` classes and NO naive-ui
// collapse — the two things that made the shared raw-JSON viewer render as an
// empty strip inside the teleported agent detail drawer. It therefore renders
// identically on full pages AND inside drawers.
import { computed, ref } from "vue";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";

const props = withDefaults(
  defineProps<{
    /** JSON payload to render. */
    data: Record<string, unknown> | unknown[] | string;
    /** Section header label (e.g. "Raw JSON"). */
    label: string;
    /** Toggle title inside the viewer (e.g. "View Raw JSON"). */
    title?: string;
    /** Header icon (bare name resolves as carbon). */
    icon?: string;
    /** Open the JSON viewer on mount. */
    defaultOpen?: boolean;
    /** Max viewer height (px) before it scrolls. */
    maxHeight?: number;
    /** Hide the framed label header — use when the caller already provides a
     *  section label (e.g. the drawer `.detail-section` / `.section-label`). */
    noHeader?: boolean;
    /** Wrap long JSON lines at the viewer width (default) instead of
     *  horizontal scrolling. Row-based lines keep numbers aligned on wrap. */
    wrap?: boolean;
  }>(),
  {
    title: "View Raw JSON",
    icon: "code",
    defaultOpen: true,
    maxHeight: 480,
    noHeader: false,
    wrap: true,
  },
);

const open = ref(props.defaultOpen);
const copied = ref(false);

function safeStringify(value: unknown): string {
  const seen = new WeakSet();
  try {
    return JSON.stringify(
      value,
      (_key, val) => {
        if (typeof val === "bigint") return val.toString();
        if (typeof val === "object" && val !== null) {
          if (seen.has(val as object)) return "[Circular]";
          seen.add(val as object);
        }
        return val;
      },
      2,
    );
  } catch {
    return String(value);
  }
}

const json = computed(() =>
  typeof props.data === "string" ? props.data : safeStringify(props.data),
);
const lines = computed(() => json.value.split("\n"));

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}
function syntaxColor(line: string): string {
  return escapeHtml(line)
    .replace(/(&quot;|")([\w\s@./:-]+)(&quot;|")\s*:/g, '<span class="tfo-rj-key">$1$2$3</span>:')
    .replace(/:\s*(&quot;.*?&quot;|".*?")/g, ': <span class="tfo-rj-str">$1</span>')
    .replace(/:\s*(-?\d+\.?\d*)/g, ': <span class="tfo-rj-num">$1</span>')
    .replace(/:\s*(true|false)/g, ': <span class="tfo-rj-bool">$1</span>')
    .replace(/:\s*(null)/g, ': <span class="tfo-rj-null">$1</span>');
}

async function copyJson() {
  try {
    await navigator.clipboard.writeText(json.value);
    copied.value = true;
    setTimeout(() => (copied.value = false), 2000);
  } catch {
    /* clipboard unavailable — no-op */
  }
}
</script>

<template>
  <div class="tfo-rawjson-section">
    <div v-if="!noHeader" class="tfo-rawjson-section__header">
      <TfoIcon :icon="icon" :size="14" />
      <span>{{ label }}</span>
    </div>

    <div class="tfo-rawjson-section__viewer">
      <button
        type="button"
        class="tfo-rawjson-section__toggle"
        :aria-expanded="open"
        @click="open = !open"
      >
        <TfoIcon :icon="open ? 'carbon:chevron-down' : 'carbon:chevron-right'" :size="14" />
        <TfoIcon icon="carbon:code" :size="14" />
        <span class="tfo-rawjson-section__toggle-title">{{ title }}</span>
        <span
          class="tfo-rawjson-section__copy"
          :class="{ 'is-copied': copied }"
          role="button"
          tabindex="0"
          @click.stop="copyJson"
          @keydown.enter.stop="copyJson"
        >
          <TfoIcon :icon="copied ? 'carbon:checkmark' : 'carbon:copy'" :size="12" />
          {{ copied ? "Copied!" : "Copy" }}
        </span>
      </button>

      <div
        v-show="open"
        class="tfo-rawjson-section__body"
        :class="{ 'is-wrap': wrap }"
        :style="{ maxHeight: maxHeight + 'px' }"
      >
        <!-- Row-based lines: each [number][code] pair is one flex row, so
             word-wrapped JSON keeps its number aligned. -->
        <div
          v-for="(line, i) in lines"
          :key="i"
          class="tfo-rawjson-section__row"
        >
          <span
            class="tfo-rawjson-section__num"
            aria-hidden="true"
          >{{ i + 1 }}</span>
          <code
            class="tfo-rawjson-section__code"
            v-html="syntaxColor(line)"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped src="@/platform/styles/components/_tfo-rawjson-section.scss"></style>
