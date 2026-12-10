<script setup lang="ts">
// TfoRawJson — collapsible raw JSON viewer with line numbers and copy button.
// Uses global .raw-json-collapse / .json-code-wrapper CSS from _components.scss.
import { computed, ref } from 'vue'

interface Props {
  data: Record<string, unknown> | unknown[] | string
  title?: string
  maxHeight?: number
  defaultOpen?: boolean
  /** Wrap long JSON lines at the viewer width (default) instead of
   *  horizontal scrolling. Row-based lines keep numbers aligned on wrap. */
  wrap?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  title: 'View Raw JSON',
  maxHeight: 480,
  defaultOpen: false,
  wrap: true,
})

const copied = ref(false)

// Circular-safe stringify: a raw domain/reactive object (e.g. an agent record)
// can contain a back-reference that makes plain JSON.stringify THROW, which would
// blank the whole viewer. Drop cycles and never throw so the JSON always renders.
function safeStringify(value: unknown): string {
  const seen = new WeakSet()
  try {
    return JSON.stringify(
      value,
      (_key, val) => {
        if (typeof val === 'bigint') return val.toString()
        if (typeof val === 'object' && val !== null) {
          if (seen.has(val as object)) return '[Circular]'
          seen.add(val as object)
        }
        return val
      },
      2,
    )
  } catch {
    return String(value)
  }
}

const json = computed(() => {
  if (typeof props.data === 'string') return props.data
  return safeStringify(props.data)
})

const lines = computed(() => json.value.split('\n'))

function syntaxColor(line: string): string {
  return line
    .replace(/("[\w\s@./:-]+")\s*:/g, '<span class="json-key">$1</span>:')
    .replace(/:\s*(".*?")/g, ': <span class="json-string">$1</span>')
    .replace(/:\s*(\d+\.?\d*)/g, ': <span class="json-number">$1</span>')
    .replace(/:\s*(true|false)/g, ': <span class="json-boolean">$1</span>')
    .replace(/:\s*(null)/g, ': <span class="json-null">$1</span>')
}

async function copyJson() {
  try {
    await navigator.clipboard.writeText(json.value)
    copied.value = true
    setTimeout(() => (copied.value = false), 2000)
  } catch {}
}
</script>

<template>
  <n-collapse class="raw-json-collapse" :default-expanded-names="defaultOpen ? ['raw'] : []">
    <n-collapse-item name="raw">
      <template #header>
        <div class="tfo-raw-json__header">
          <TfoIcon icon="carbon:code" :size="14" />
          <span>{{ title }}</span>
        </div>
      </template>
      <template #header-extra>
        <n-button
          size="tiny"
          quaternary
          :type="copied ? 'success' : 'default'"
          @click.stop="copyJson"
        >
          <template #icon>
            <TfoIcon :icon="copied ? 'carbon:checkmark' : 'carbon:copy'" :size="12" />
          </template>
          {{ copied ? 'Copied!' : 'Copy' }}
        </n-button>
      </template>
      <div
        class="json-code-wrapper"
        :class="{ 'is-wrap': wrap }"
        :style="{ maxHeight: maxHeight + 'px' }"
      >
        <!-- Row-based lines: each [number][code] pair is one flex row, so
             word-wrapped JSON keeps its number aligned. -->
        <div
          v-for="(line, i) in lines"
          :key="i"
          class="json-line-row"
        >
          <span
            class="line-number"
            aria-hidden="true"
          >{{ i + 1 }}</span>
          <code
            class="json-highlight"
            v-html="syntaxColor(line)"
          />
        </div>
      </div>
    </n-collapse-item>
  </n-collapse>
</template>

<style scoped lang="scss" src="@/styles/sfc/platform/components/detail/TfoRawJson.scss"></style>
