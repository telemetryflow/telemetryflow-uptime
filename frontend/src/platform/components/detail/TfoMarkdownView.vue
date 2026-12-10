<script setup lang="ts">
// TfoMarkdownView — the standard read-only markdown preview surface with a
// Tab-Rails (segment) switch: Markdown (formatted preview, default) ↔ Raw
// text, exactly like the Logs family tab rails (icon + label).
//
// Markdown renders GFM via marked + DOMPurify sanitize. Mermaid code blocks
// (\`\`\`mermaid) render lazily via the mermaid runtime when available —
// falls back to the plain code block when the package is absent.
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { marked } from 'marked'
import DOMPurify from 'dompurify'

marked.setOptions({
  breaks: true,
  gfm: true,
})

// Mermaid SVG sanitize profile — trusted local runtime output, but still
// passes through DOMPurify with a permissive SVG allowlist (flowchart /
// sequence / gantt tags + attributes). `<image>` + `xlink:href` are
// intentionally NOT allowed: vector diagrams never need raster <image>
// embeds, and permitting them would allow external-resource loads.
const MERMAID_SANITIZE = {
  ADD_TAGS: [
    'svg', 'path', 'g', 'rect', 'circle', 'line', 'text', 'tspan', 'defs',
    'style', 'marker', 'polygon', 'ellipse', 'title', 'foreignObject',
    'div', 'span', 'p', 'br', 'i', 'b', 'em', 'use',
    'linearGradient', 'stop', 'pattern', 'clipPath',
  ],
  ADD_ATTR: [
    'viewBox', 'd', 'fill', 'stroke', 'stroke-width', 'stroke-linecap',
    'stroke-dasharray', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r',
    'rx', 'ry', 'width', 'height', 'transform', 'points', 'class', 'style',
    'id', 'href', 'xmlns', 'xmlns:xlink', 'role',
    'aria-roledescription', 'aria-label', 'font-family', 'font-size',
    'font-weight', 'text-anchor', 'markerWidth', 'markerHeight', 'refX',
    'refY', 'orient', 'offset', 'stop-color', 'gradientUnits',
    'clip-path', 'patternUnits', 'preserveAspectRatio', 'version',
    'dominant-baseline',
  ],
}

const props = withDefaults(
  defineProps<{
    /** Raw markdown source (empty renders the empty state). */
    source: string | null | undefined
    /** Max rendered height (px) before the preview scrolls. Default no cap. */
    maxHeight?: number
    /** Hide the Markdown/Raw rail (render the `defaultView` only). */
    noSwitch?: boolean
    /** Initial (and, with `noSwitch`, locked) view. */
    defaultView?: 'markdown' | 'raw'
  }>(),
  {
    maxHeight: 0,
    noSwitch: false,
    defaultView: 'markdown',
  },
)

const view = ref<'markdown' | 'raw'>(props.defaultView)

const tabs = computed(() => [
  { name: 'markdown', label: 'Markdown', icon: 'carbon:document' },
  { name: 'raw', label: 'Raw', icon: 'carbon:code' },
])

const html = computed(() => {
  if (!props.source?.trim()) return ''
  return DOMPurify.sanitize(marked(props.source) as string)
})

const isEmpty = computed(() => !props.source?.trim())

// ── Mermaid lazy runtime ─────────────────────────────────────────────────
// Loaded once on first markdown render; absence degrades gracefully to the
// code block. Diagrams are keyed by their fenced content hash so repeated
// renders reuse the SVG.
let mermaidRuntime: any = null
let mermaidTried = false
let mermaidSeq = 0
const bodyEl = useTemplateRef<HTMLElement>('bodyEl')

async function ensureMermaid(): Promise<boolean> {
  if (mermaidTried) return !!mermaidRuntime
  mermaidTried = true
  try {
    // Dynamic import keeps the (large) runtime out of the main bundle.
    const mod: any = await import('mermaid')
    mermaidRuntime = mod.default ?? mod
    mermaidRuntime.initialize({
      startOnLoad: false,
      theme: document.documentElement.getAttribute('data-tfo-theme') === 'light' ? 'default' : 'dark',
      securityLevel: 'strict',
      fontFamily: 'Inter, sans-serif',
    })
  } catch {
    mermaidRuntime = null
  }
  return !!mermaidRuntime
}

async function renderDiagrams(): Promise<void> {
  const root = bodyEl.value
  if (!root) return
  const blocks = Array.from(
    root.querySelectorAll<HTMLElement>('pre > code.language-mermaid'),
  )
  if (blocks.length === 0) return
  if (!(await ensureMermaid())) return

  for (const block of blocks) {
    const pre = block.parentElement as HTMLPreElement
    if (!pre || pre.dataset.mermaidRendered === '1') continue
    const def = block.textContent ?? ''
    if (!def.trim()) continue
    try {
      const { svg } = await mermaidRuntime.render(`tfo-md-${++mermaidSeq}`, def)
      const holder = document.createElement('div')
      holder.className = 'tfo-markdown-view__mermaid'
      holder.innerHTML = DOMPurify.sanitize(svg, MERMAID_SANITIZE)
      pre.replaceWith(holder)
      pre.dataset.mermaidRendered = '1'
    } catch {
      // Render failure → keep the plain code block visible.
    }
  }
}

watch(
  () => [html.value, view.value] as const,
  async () => {
    if (view.value !== 'markdown' || isEmpty.value) return
    await nextTick()
    void renderDiagrams()
  },
  { immediate: true },
)
</script>

<template>
  <div class="tfo-markdown-view">
    <!-- Tab Rails switch (Logs-family look): Markdown ↔ Raw -->
    <div
      v-if="!noSwitch && !isEmpty"
      class="tfo-markdown-view__tabs"
    >
      <n-tabs
        :value="view"
        type="segment"
        animated
        class="tfo-md-tabs"
        @update:value="(v: string | number) => (view = v as 'markdown' | 'raw')"
      >
        <n-tab-pane
          v-for="tab in tabs"
          :key="tab.name"
          :name="tab.name"
          display-directive="show"
        >
          <template #tab>
            <div class="tab-label">
              <TfoIcon
                :icon="tab.icon"
                class="tab-icon"
              />
              <span>{{ tab.label }}</span>
            </div>
          </template>
        </n-tab-pane>
      </n-tabs>
    </div>

    <!-- Empty state -->
    <div
      v-if="isEmpty"
      class="tfo-markdown-view__empty"
    >
      <TfoIcon
        icon="carbon:document-blank"
        :size="28"
      />
      <span>No content</span>
    </div>

    <!-- Formatted markdown preview -->
    <div
      v-else-if="view === 'markdown'"
      ref="bodyEl"
      class="tfo-markdown-view__body chat-markdown"
      :class="{ 'is-scrollable': maxHeight > 0 }"
      :style="maxHeight > 0 ? { maxHeight: `${maxHeight}px` } : undefined"
      v-html="html"
    />

    <!-- Raw text (monospace, line-numbered viewer look) -->
    <div
      v-else
      class="tfo-markdown-view__raw"
      :class="{ 'is-scrollable': maxHeight > 0 }"
      :style="maxHeight > 0 ? { maxHeight: `${maxHeight}px` } : undefined"
    >
      <pre class="tfo-markdown-view__pre">{{ source }}</pre>
    </div>
  </div>
</template>

<style scoped lang="scss">

.tfo-markdown-view {
  display: flex;
  flex-direction: column;
  gap: 10px;

  // ── Tab rail (segment) — Logs-family styling ──
  &__tabs {
    display: flex;
    justify-content: flex-end;

    // The n-tabs act purely as a Markdown/Raw switch — content lives outside
    // the panes, so collapse the (empty) pane wrapper entirely.
    :deep(.n-tabs-pane-wrapper),
    :deep(.n-tab-pane) {
      display: none;
    }
  }

  // ── Markdown preview surface ──
  &__body {
    background: var(--bg-card);
    border: 1px solid var(--border-subtle, rgba(128, 140, 170, 0.35));
    border-radius: 8px;
    padding: 16px 18px;

    &.is-scrollable {
      overflow-y: auto;

      &::-webkit-scrollbar {
        width: 10px;
      }
      &::-webkit-scrollbar-track {
        background: transparent;
      }
      &::-webkit-scrollbar-thumb {
        background: rgba(148, 163, 184, 0.3);
        border-radius: 5px;

        &:hover {
          background: rgba(148, 163, 184, 0.5);
        }
      }
    }

    // Mermaid diagram frames — centered, scrollable on overflow
    :deep(.tfo-markdown-view__mermaid) {
      margin: 12px 0;
      padding: 12px;
      border: 1px solid var(--border);
      border-radius: 8px;
      background: var(--bg-tertiary);
      text-align: center;
      overflow-x: auto;

      svg {
        max-width: 100%;
        height: auto;
      }
    }
  }

  // ── Raw text pane ──
  &__raw {
    background: var(--bg-card);
    border: 1px solid var(--border-subtle, rgba(128, 140, 170, 0.35));
    border-radius: 8px;

    &.is-scrollable {
      overflow-y: auto;

      &::-webkit-scrollbar {
        width: 10px;
      }
      &::-webkit-scrollbar-thumb {
        background: rgba(148, 163, 184, 0.3);
        border-radius: 5px;
      }
    }
  }

  &__pre {
    margin: 0;
    padding: 14px 16px;
    font-family: var(--font-mono);
    font-size: 11px;
    line-height: 16px;
    color: var(--text-primary);
    white-space: pre-wrap;
    word-break: break-word;
  }

  // ── Empty state ──
  &__empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    padding: 28px 0;
    color: var(--text-tertiary);
    font-size: 0.8125rem;
    border: 1px dashed var(--border);
    border-radius: 8px;
  }
}

// Tab label — identical markup/classes to the Logs rails
.tab-label {
  display: flex;
  align-items: center;
  gap: 8px;
}

.tab-icon {
  font-size: 16px;
}
</style>
<style scoped src="@/platform/styles/components/_tfo-chat-markdown.scss"></style>
