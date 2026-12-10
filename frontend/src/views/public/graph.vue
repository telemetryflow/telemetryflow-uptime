<script setup lang="ts">
/**
 * Public Graph View
 *
 * No-auth page served at /public/graphs/:token
 * Resolves a 48-char public token → graph metadata, then renders the graph.
 *
 * Data access: uses plain axios (no JWT) against the public API endpoint
 * GET /api/v2/public/graphs/:token
 */
import { ref, computed, onMounted } from "vue";
import { useRoute } from "vue-router";
import { Icon } from "@iconify/vue";
import { NSpin, NButton, NTag, NTooltip } from "naive-ui";
import axios from "axios";
import { config } from "@/config";
import { getApiErrorMessage } from "@/utils/api-error";
import { whiteLabelConfig } from "@/config/whitelabel";

// ─── Types ────────────────────────────────────────────────────────────────────

interface SharedGraphMeta {
  graphId: string;
  title: string;
  defaultQueries: Array<{ dialect: string; expression: string }>;
  isPublic: boolean;
  publicToken: string;
  shareUrl: string | null;
  shortCode: string | null;
  shortUrl: string | null;
  expiresAt: string | null;
  createdAt: string;
}

// ─── State ────────────────────────────────────────────────────────────────────

const route = useRoute();
const token = computed(() => route.params.token as string);

const loading = ref(true);
const meta = ref<SharedGraphMeta | null>(null);
const error = ref<string | null>(null);
const linkCopied = ref(false);

// ─── Fetch ────────────────────────────────────────────────────────────────────

async function fetchMeta() {
  loading.value = true;
  error.value = null;
  try {
    const base = config.iamApiUrl || "";
    const { data } = await axios.get<SharedGraphMeta>(
      `${base}/api/v2/public/graphs/${token.value}`,
    );
    meta.value = data;
  } catch (e: any) {
    if (e?.response?.status === 404) {
      error.value = "Link not found or has expired.";
    } else {
      error.value = getApiErrorMessage(e, "Failed to load graph.");
    }
  } finally {
    loading.value = false;
  }
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

const pageTitle = computed(() => meta.value?.title ?? "Shared Graph");

const shortUrl = computed(() => {
  if (!meta.value?.shortCode) return null;
  return `${window.location.origin}/s/${meta.value.shortCode}`;
});

const fullUrl = computed(() => window.location.href);

async function copyUrl(url: string) {
  try {
    await navigator.clipboard.writeText(url);
    linkCopied.value = true;
    setTimeout(() => {
      linkCopied.value = false;
    }, 2000);
  } catch {
    // clipboard not available
  }
}

const expiresLabel = computed(() => {
  if (!meta.value?.expiresAt) return "Never expires";
  const d = new Date(meta.value.expiresAt);
  return `Expires ${d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })}`;
});

const dialectIcon: Record<string, string> = {
  promql: "carbon:chart-line",
  tfql: "carbon:data-vis-1",
  clickhouse: "carbon:data-table",
  sql: "carbon:sql",
  none: "carbon:undefined",
};

// ─── Init ─────────────────────────────────────────────────────────────────────

onMounted(fetchMeta);
</script>

<template>
  <div class="pg-root">
    <!-- ── Top bar ───────────────────────────────────────────────────────── -->
    <header class="pg-topbar">
      <div class="pg-topbar-brand">
        <Icon
          icon="simple-icons:opentelemetry"
          class="pg-brand-icon"
        />
        <span class="pg-brand-name">{{ whiteLabelConfig.brandName }}</span>
      </div>
      <n-tag
        size="small"
        type="info"
        round
      >
        Public View
      </n-tag>
    </header>

    <!-- ── Main ─────────────────────────────────────────────────────────── -->
    <main class="pg-main">
      <!-- Loading -->
      <div
        v-if="loading"
        class="pg-center"
      >
        <n-spin size="large" />
        <span class="pg-loading-label">Loading graph…</span>
      </div>

      <!-- Error / Expired -->
      <div
        v-else-if="error"
        class="pg-center pg-error-state"
      >
        <Icon
          icon="carbon:warning-alt"
          class="pg-error-icon"
        />
        <h2 class="pg-error-title">
          Graph not available
        </h2>
        <p class="pg-error-body">
          {{ error }}
        </p>
        <n-button
          type="primary"
          size="medium"
          tag="a"
          href="/login"
        >
          <template #icon>
            <Icon
              icon="carbon:login"
              :width="16"
            />
          </template>
          Sign in to TelemetryFlow
        </n-button>
      </div>

      <!-- Graph Card -->
      <template v-else-if="meta">
        <div class="pg-card">
          <!-- Card Header -->
          <div class="pg-card-header">
            <div class="pg-card-title-row">
              <h1 class="pg-title">
                {{ meta.title }}
              </h1>
              <div class="pg-title-badges">
                <n-tag
                  size="small"
                  type="default"
                  round
                >
                  {{
                    meta.graphId
                  }}
                </n-tag>
                <n-tag
                  size="small"
                  type="default"
                  round
                >
                  <template #icon>
                    <Icon
                      icon="carbon:time"
                      :width="12"
                    />
                  </template>
                  {{ expiresLabel }}
                </n-tag>
              </div>
            </div>
          </div>

          <!-- Live Data Note -->
          <div class="pg-note">
            <Icon
              icon="carbon:information"
              :width="15"
              class="pg-note-icon"
            />
            <span>
              This is a public graph definition shared from
              <strong>{{ whiteLabelConfig.brandName }}</strong>. Live telemetry data requires authentication.
            </span>
            <n-button
              size="tiny"
              type="primary"
              tag="a"
              href="/login"
              class="pg-note-login"
            >
              Sign in for live data
            </n-button>
          </div>

          <!-- Query Definitions -->
          <div class="pg-section">
            <div class="pg-section-title">
              <Icon
                icon="carbon:code"
                :width="14"
              />
              <span>Graph Queries</span>
            </div>

            <div
              v-if="!meta.defaultQueries?.length"
              class="pg-empty-queries"
            >
              No query definitions recorded.
            </div>

            <div
              v-for="(q, idx) in meta.defaultQueries"
              :key="idx"
              class="pg-query-block"
            >
              <div class="pg-query-header">
                <Icon
                  :icon="dialectIcon[q.dialect] || 'carbon:code'"
                  :width="13"
                />
                <span class="pg-query-dialect">{{
                  (q.dialect || "query").toUpperCase()
                }}</span>
                <span class="pg-query-index">#{{ idx + 1 }}</span>
              </div>
              <pre class="pg-query-expr">{{ q.expression || "(empty)" }}</pre>
            </div>
          </div>

          <!-- Share Links Section -->
          <div class="pg-section">
            <div class="pg-section-title">
              <Icon
                icon="carbon:link"
                :width="14"
              />
              <span>Share Links</span>
            </div>

            <!-- Short URL -->
            <div
              v-if="shortUrl"
              class="pg-url-row"
            >
              <span class="pg-url-label">Short link</span>
              <code class="pg-url-value">{{ shortUrl }}</code>
              <n-tooltip>
                <template #trigger>
                  <button
                    class="pg-copy-btn"
                    @click="copyUrl(shortUrl!)"
                  >
                    <Icon
                      :icon="linkCopied ? 'carbon:checkmark' : 'carbon:copy'"
                      :width="14"
                    />
                  </button>
                </template>
                {{ linkCopied ? "Copied!" : "Copy short link" }}
              </n-tooltip>
            </div>

            <!-- Full URL -->
            <div class="pg-url-row">
              <span class="pg-url-label">Full link</span>
              <code class="pg-url-value pg-url-value--full">{{ fullUrl }}</code>
              <n-tooltip>
                <template #trigger>
                  <button
                    class="pg-copy-btn"
                    @click="copyUrl(fullUrl)"
                  >
                    <Icon
                      icon="carbon:copy"
                      :width="14"
                    />
                  </button>
                </template>
                Copy full link
              </n-tooltip>
            </div>
          </div>
        </div>

        <!-- CTA Footer -->
        <div class="pg-cta">
          <n-button
            type="primary"
            size="large"
            tag="a"
            href="/login"
          >
            <template #icon>
              <Icon
                icon="simple-icons:opentelemetry"
                :width="16"
              />
            </template>
            View live data in {{ whiteLabelConfig.brandName }}
          </n-button>
        </div>
      </template>
    </main>

    <!-- ── Footer ────────────────────────────────────────────────────────── -->
    <footer class="pg-footer">
      <span>Powered by</span>
      <Icon
        icon="simple-icons:opentelemetry"
        :width="13"
        style="color: #6366f1"
      />
      <strong>{{ whiteLabelConfig.brandName }}</strong>
    </footer>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/public/graph.scss"></style>
