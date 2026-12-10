<script setup lang="ts">
// TfoQueryViewer — the standard line-numbered SQL/Query viewer, matching the
// Raw JSON viewer look (line gutter + syntax highlighting + copy + framed
// surface), theme-aware in dark AND light. Rows are rendered as
// [number][code] flex pairs, so word-wrapped code keeps its number aligned.
// Registered platform component — reuse for every query display.
import { computed, ref } from 'vue'
import TfoIcon from '@/platform/components/icons/TfoIcon.vue'
import { sqlBeautify } from '@/platform/utils/sqlBeautify'

const props = withDefaults(
  defineProps<{
    /** SQL / query text to display. */
    data: string
    /** Header label above the viewer. */
    label?: string
    /** Header icon (bare name resolves as carbon). */
    icon?: string
    /** Open the viewer on mount. */
    defaultOpen?: boolean
    /** Max viewer height (px) before it scrolls. */
    maxHeight?: number
    /** Hide the framed label header — use when the caller already provides a
     * section label (drawer `.detail-section` / `.section-label`). */
    noHeader?: boolean
    /** Wrap long lines at the viewer width (default). false → horizontal scroll. */
    wrap?: boolean
    /** Pretty-print the SQL (major clauses on their own lines, indented JOIN
     * blocks, wrapped AND/OR). Default true; set false for verbatim text. */
    beautify?: boolean
    /** Disable SQL keyword highlighting (plain text). */
    plain?: boolean
  }>(),
  {
    label: 'Query',
    icon: 'carbon:sql',
    defaultOpen: true,
    maxHeight: 320,
    noHeader: false,
    wrap: true,
    beautify: true,
    plain: false,
  },
)

const open = ref(props.defaultOpen)
const copied = ref(false)

const text = computed(() =>
  props.beautify ? sqlBeautify(props.data ?? '') : (props.data ?? ''),
)
const lines = computed(() => text.value.split('\n'))

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

/** Light SQL highlighting — keywords, strings, numbers, comments. */
const SQL_KEYWORDS =
  'SELECT|FROM|WHERE|JOIN|LEFT|RIGHT|INNER|OUTER|FULL|ON|AND|OR|NOT|NULL|IS|IN|LIKE|ILIKE|AS|INSERT|INTO|VALUES|UPDATE|SET|DELETE|CREATE|TABLE|INDEX|VIEW|ALTER|DROP|WITH|GROUP|BY|ORDER|HAVING|LIMIT|OFFSET|DISTINCT|UNION|ALL|CASE|WHEN|THEN|ELSE|END|EXISTS|BETWEEN|ASC|DESC|COUNT|SUM|AVG|MIN|MAX|COALESCE|CAST|RETURNING|CONFLICT|DO|NOTHING|EXPLAIN|ANALYZE|VACUUM|BEGIN|COMMIT|ROLLBACK|USE|SHOW|DESCRIBE|TRUNCATE|REPLACE|MERGE'

function syntaxColor(line: string): string {
  const esc = escapeHtml(line)
  if (props.plain) return esc
  return esc
    // strings ('…' / "…") — protect first
    .replace(/(&#39;|')([^&']*)(&#39;|')/g, '<span class="tfo-qv-str">$1$2$3</span>')
    .replace(/(&quot;|")([^&"]*)(&quot;|")/g, '<span class="tfo-qv-str">$1$2$3</span>')
    // line comments (-- …)
    .replace(/(--.*)$/g, '<span class="tfo-qv-com">$1</span>')
    // numbers
    .replace(/\b(\d+\.?\d*)\b/g, '<span class="tfo-qv-num">$1</span>')
    // keywords (word-boundary, case-insensitive)
    .replace(new RegExp(`\\b(${SQL_KEYWORDS})\\b`, 'gi'), '<span class="tfo-qv-kw">$1</span>')
}

async function copyQuery() {
  try {
    await navigator.clipboard.writeText(text.value)
    copied.value = true
    setTimeout(() => (copied.value = false), 2000)
  } catch {
    /* clipboard unavailable — no-op */
  }
}
</script>

<template>
  <div class="tfo-query-viewer">
    <div
      v-if="!noHeader"
      class="tfo-query-viewer__header"
    >
      <TfoIcon
        :icon="icon"
        :size="14"
      />
      <span>{{ label }}</span>
    </div>

    <div class="tfo-query-viewer__frame">
      <button
        type="button"
        class="tfo-query-viewer__toggle"
        :aria-expanded="open"
        @click="open = !open"
      >
        <TfoIcon
          :icon="open ? 'carbon:chevron-down' : 'carbon:chevron-right'"
          :size="14"
        />
        <TfoIcon
          icon="carbon:sql"
          :size="14"
        />
        <span class="tfo-query-viewer__toggle-title">{{ label }}</span>
        <span
          class="tfo-query-viewer__copy"
          :class="{ 'is-copied': copied }"
          role="button"
          tabindex="0"
          @click.stop="copyQuery"
          @keydown.enter.stop="copyQuery"
        >
          <TfoIcon
            :icon="copied ? 'carbon:checkmark' : 'carbon:copy'"
            :size="12"
          />
          {{ copied ? 'Copied!' : 'Copy' }}
        </span>
      </button>

      <div
        v-show="open"
        class="tfo-query-viewer__body"
        :class="{ 'is-wrap': wrap }"
        :style="{ maxHeight: maxHeight + 'px' }"
      >
        <!-- Row-based lines: each number rides its own code row, so wrapped
             code keeps the number aligned; numbers stick left on h-scroll. -->
        <div
          v-for="(line, i) in lines"
          :key="i"
          class="tfo-query-viewer__row"
        >
          <span class="tfo-query-viewer__num">{{ i + 1 }}</span>
          <code
            class="tfo-query-viewer__code"
            v-html="syntaxColor(line)"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped src="@/platform/styles/components/_tfo-query-viewer.scss"></style>
<style src="@/platform/styles/components/_tfo-query-viewer-theme.scss"></style>
