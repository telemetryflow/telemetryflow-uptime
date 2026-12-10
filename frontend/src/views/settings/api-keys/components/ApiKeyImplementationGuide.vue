<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { NText, NTooltip, NButton, useMessage } from "naive-ui";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import { TfoSelect } from "@/platform";
import { copyToClipboard } from "@/utils/clipboard";
import {
  useApiKeyGuide,
  codeBlock,
  installCode,
  binaryCode,
  dockerCliCode,
  helmRepoCode,
  k8sApplyCode,
  k8sRotateApplyCode,
  TFO_AGENT_VERSION,
  TFO_COLLECTOR_VERSION,
  type KeyParams,
} from "./useApiKeyGuide";

interface Props {
  mode: "create" | "rotate";
  keys: KeyParams | null;
}

const props = defineProps<Props>();

const { t } = useI18n();
const message = useMessage();

const {
  implGuideTab,
  implInstallPlatform,
  otlpTransport,
  transportOptions,
  guideTabs,
  installPlatformOptions,
  rawOf,
  resetGuide,
} = useApiKeyGuide();

// Whether the OTLP export transport toggle is relevant to the active tab.
// The install/binary/dockercli tabs carry only the REST API endpoint + key, so
// the gRPC|HTTP OTLP choice applies to env / docker-compose / k8s manifest /
// helm (where the Agent's OTLP exporter endpoint + protocol are configured).
const TRANSPORT_TABS = ["env", "docker", "k8s-manifest", "helm"] as const;
const showTransportToggle = computed(() =>
  props.mode === "create" &&
  (TRANSPORT_TABS as readonly string[]).includes(implGuideTab.value),
);

const activeTransportHint = computed(
  () =>
    transportOptions.value.find((o) => o.value === otlpTransport.value)?.hint ??
    "",
);

// Resolved OTLP export values for the Agent → Collector hop, per transport.
// gRPC (:4317) is the secure default; HTTP (:4318) is the OTLP/HTTP alternative.
// Ports/paths verified against telemetryflow-agent config (GetOTLPEndpoint,
// getDefaultEndpointPath → /v2/<signal>) and the collector receiver ports.
const otlp = computed(() => {
  const grpc = otlpTransport.value === "grpc";
  return {
    isGrpc: grpc,
    protocol: grpc ? "grpc" : "http",
    port: grpc ? "4317" : "4318",
    // Agent env endpoint (base host:port; the agent appends /v2/<signal> for HTTP).
    composeEndpoint: grpc
      ? "https://tfo-collector:4317"
      : "https://tfo-collector:4318",
    genericEndpoint: grpc
      ? "https://<collector-host>:4317"
      : "https://<collector-host>:4318",
    // Production ingress endpoint (no port; TLS on :443).
    ingressEndpoint: grpc
      ? "https://grpc.collector.telemetryflow.id"
      : "https://collector.telemetryflow.id/v2/<signal>",
    ingressNote: grpc
      ? "External ingress (gRPC, :443, no path): https://grpc.collector.telemetryflow.id"
      : "Agent appends /v2/{metrics,traces,logs}. External ingress: https://collector.telemetryflow.id/v2/<signal>",
  };
});

defineExpose({ resetGuide });

// ==================== CODE BLOCKS ====================

// --- Shared (identical for create and rotate) ---
const agentInstallCode = computed(() =>
  props.keys
    ? installCode(implInstallPlatform.value, "agent", props.keys)
    : "",
);
const collectorInstallCode = computed(() =>
  props.keys
    ? installCode(implInstallPlatform.value, "collector", props.keys)
    : "",
);
const agentBinaryCode = computed(() =>
  props.keys ? binaryCode(implInstallPlatform.value, "agent", props.keys) : "",
);
const collectorBinaryCode = computed(() =>
  props.keys
    ? binaryCode(implInstallPlatform.value, "collector", props.keys)
    : "",
);
const agentDockerCliCode = computed(() =>
  props.keys ? dockerCliCode("agent", props.keys) : "",
);
const collectorDockerCliCode = computed(() =>
  props.keys ? dockerCliCode("collector", props.keys) : "",
);

// --- Env code ---
const envCode = computed(() => {
  if (!props.keys) return "";
  if (props.mode === "create") {
    const { rawApiKeyId: id, rawApiKeySecret: sec } = props.keys;
    const o = otlp.value;
    const exportLabel = o.isGrpc
      ? "OTLP export → Collector — gRPC + TLS (DEFAULT · recommended)"
      : "OTLP export → Collector — OTLP/HTTP + TLS (alternative)";
    return codeBlock(
      `# Credentials (same for Agent and Collector)
TELEMETRYFLOW_API_KEY_ID=${id}
TELEMETRYFLOW_API_KEY_SECRET=${sec}

# ── TFO Agent ──
# REST register/heartbeat → Platform
TELEMETRYFLOW_API_ENDPOINT=https://<platform-host>/api/v2
# ${exportLabel}
TELEMETRYFLOW_ENDPOINT=${o.genericEndpoint}
TELEMETRYFLOW_PROTOCOL=${o.protocol}
TELEMETRYFLOW_TLS_ENABLED=true
TELEMETRYFLOW_TLS_SKIP_VERIFY=false
# ${o.ingressNote}

# ── TFO Collector ──
# Exporter → Platform (TLS)
TELEMETRYFLOW_ENDPOINT=https://<platform-host>
# OTLP receiver TLS — Collector serves 4317/4318 over TLS by default
TELEMETRYFLOW_TLS_CERT_FILE=/etc/tfo-collector/certs/tls.crt
TELEMETRYFLOW_TLS_KEY_FILE=/etc/tfo-collector/certs/tls.key`,
      "env",
    );
  }
  // rotate
  const { rawApiKeyId: id, apiKeyId, rawApiKeySecret: sec } = props.keys;
  const effectiveId = id ?? apiKeyId ?? "";
  return codeBlock(
    `# Key ID unchanged — update these two values only
TELEMETRYFLOW_API_KEY_ID=${effectiveId}
TELEMETRYFLOW_API_KEY_SECRET=${sec}`,
    "env",
  );
});

// --- docker-compose code ---
const dockerCode = computed(() => {
  if (!props.keys) return "";
  const id = props.keys.rawApiKeyId ?? props.keys.apiKeyId ?? "";
  const sec = props.keys.rawApiKeySecret;
  const o = otlp.value;
  const agentExportLabel = o.isGrpc
    ? "OTLP export → Collector — gRPC + TLS (default, recommended)"
    : "OTLP export → Collector — OTLP/HTTP + TLS (alternative)";
  return codeBlock(
    `services:
  tfo-collector:
    image: telemetryflow/telemetryflow-collector:${TFO_COLLECTOR_VERSION}
    command: ["--config=/etc/tfo-collector/tfo-collector.yaml"]
    container_name: telemetryflow_platform_tfo_collector
    restart: unless-stopped
    ports:
      - "4317:4317"    # OTLP gRPC
      - "4318:4318"    # OTLP HTTP
      - "8889:8889"    # Prometheus metrics
      - "13133:13133"  # Health check
    environment:
      - TELEMETRYFLOW_ENDPOINT=http://host.docker.internal:3000
      - TELEMETRYFLOW_API_KEY_ID=${id}
      - TELEMETRYFLOW_API_KEY_SECRET=${sec}
      - TELEMETRYFLOW_COLLECTOR_ID=telemetryflow_platform_tfo_collector
      - TELEMETRYFLOW_ENVIRONMENT=production
      # OTLP receivers serve TLS by default — mount the cert/key (self-signed OK for local dev)
      - TELEMETRYFLOW_TLS_CERT_FILE=/etc/tfo-collector/certs/tls.crt
      - TELEMETRYFLOW_TLS_KEY_FILE=/etc/tfo-collector/certs/tls.key
    volumes:
      - ./config/tfo-collector/tfo-collector.yaml:/etc/tfo-collector/tfo-collector.yaml:ro
      - ./certs:/etc/tfo-collector/certs:ro
    extra_hosts:
      - "host.docker.internal:host-gateway"
    healthcheck:
      test: ["CMD", "wget", "--spider", "-q", "http://localhost:13133"]
      interval: 10s
      timeout: 5s
      retries: 5
      start_period: 10s

  tfo-agent:
    image: telemetryflow/telemetryflow-agent:${TFO_AGENT_VERSION}
    container_name: telemetryflow_platform_tfo_agent
    hostname: tfo-agent
    restart: unless-stopped
    ports:
      - "9191:9191"    # Health & metrics
    environment:
      - TZ=UTC
      # ${agentExportLabel}
      - TELEMETRYFLOW_ENDPOINT=${o.composeEndpoint}
      - TELEMETRYFLOW_PROTOCOL=${o.protocol}
      - TELEMETRYFLOW_TLS_SKIP_VERIFY=true   # local-dev only: Collector uses a self-signed cert
      # REST register/heartbeat → Platform
      - TELEMETRYFLOW_API_ENDPOINT=http://host.docker.internal:3000/api/v2
      - TELEMETRYFLOW_API_KEY_ID=${id}
      - TELEMETRYFLOW_API_KEY_SECRET=${sec}
      - TELEMETRYFLOW_ID=telemetryflow_platform_tfo_agent
      - TELEMETRYFLOW_HOSTNAME=tfo-agent
    volumes:
      - ./config/tfo-agent/tfo-agent.yaml:/etc/tfo-agent/tfo-agent.yaml:ro
      - /proc:/host/proc:ro
      - /sys:/host/sys:ro
    extra_hosts:
      - "host.docker.internal:host-gateway"
    healthcheck:
      test: ["CMD-SHELL", "wget --spider -q http://localhost:9191/health || exit 1"]
      interval: 30s
      timeout: 5s
      retries: 3
      start_period: 15s`,
    "yaml",
  );
});

// --- Kubernetes Secret code ---
const k8sCode = computed(() => {
  if (!props.keys) return "";
  const id = props.keys.rawApiKeyId ?? props.keys.apiKeyId ?? "";
  const sec = props.keys.rawApiKeySecret;
  if (props.mode === "create") {
    return codeBlock(
      `apiVersion: v1
kind: Secret
metadata:
  name: tfo-credentials
  namespace: telemetryflow
type: Opaque
stringData:
  TELEMETRYFLOW_API_KEY_ID: "${id}"
  TELEMETRYFLOW_API_KEY_SECRET: "${sec}"
---
# In your Deployment spec.containers[]:
envFrom:
  - secretRef:
      name: tfo-credentials`,
      "yaml",
    );
  }
  // rotate
  return codeBlock(
    `kubectl patch secret tfo-credentials \\
  -n telemetryflow \\
  --type='json' \\
  -p='[
    {"op":"replace","path":"/stringData/TELEMETRYFLOW_API_KEY_SECRET",
     "value":"${sec}"}
  ]'

# Restart pods to pick up new secret
kubectl rollout restart deployment/tfo-agent -n telemetryflow
kubectl rollout restart deployment/tfo-collector -n telemetryflow`,
    "bash",
  );
});

// --- K8s Manifest code ---
const k8sManifestCode = computed(() => {
  if (!props.keys) return "";
  const id = props.keys.rawApiKeyId ?? props.keys.apiKeyId ?? "";
  const sec = props.keys.rawApiKeySecret;
  const o = otlp.value;
  if (props.mode === "create") {
    const otlpLabel = o.isGrpc
      ? "OTLP export → Collector — gRPC + TLS (default, recommended)"
      : "OTLP export → Collector — OTLP/HTTP + TLS (alternative)";
    return codeBlock(
      `apiVersion: v1
kind: Secret
metadata:
  name: tfo-credentials
  namespace: telemetryflow
type: Opaque
stringData:
  TELEMETRYFLOW_API_KEY_ID: "${id}"
  TELEMETRYFLOW_API_KEY_SECRET: "${sec}"
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: tfo-agent
  namespace: telemetryflow
spec:
  replicas: 1
  selector:
    matchLabels:
      app: tfo-agent
  template:
    metadata:
      labels:
        app: tfo-agent
    spec:
      containers:
        - name: tfo-agent
          image: telemetryflow/telemetryflow-agent:${TFO_AGENT_VERSION}
          envFrom:
            - secretRef:
                name: tfo-credentials
          env:
            # REST register/heartbeat → Platform
            - name: TELEMETRYFLOW_API_ENDPOINT
              value: "https://your-platform-host/api/v2"
            # ${otlpLabel}
            - name: TELEMETRYFLOW_ENDPOINT
              value: "${o.composeEndpoint}"
            - name: TELEMETRYFLOW_PROTOCOL
              value: "${o.protocol}"
            - name: TELEMETRYFLOW_TLS_ENABLED
              value: "true"
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: tfo-collector
  namespace: telemetryflow
spec:
  replicas: 1
  selector:
    matchLabels:
      app: tfo-collector
  template:
    metadata:
      labels:
        app: tfo-collector
    spec:
      containers:
        - name: tfo-collector
          image: telemetryflow/telemetryflow-collector:${TFO_COLLECTOR_VERSION}
          envFrom:
            - secretRef:
                name: tfo-credentials
          env:
            - name: TELEMETRYFLOW_ENDPOINT
              value: "https://your-platform-host"`,
      "yaml",
    );
  }
  // rotate
  return codeBlock(
    `# Apply updated Secret with new credentials
apiVersion: v1
kind: Secret
metadata:
  name: tfo-credentials
  namespace: telemetryflow
type: Opaque
stringData:
  TELEMETRYFLOW_API_KEY_ID: "${id}"
  TELEMETRYFLOW_API_KEY_SECRET: "${sec}"`,
    "yaml",
  );
});

const k8sApplyBlock = props.mode === "create" ? k8sApplyCode : k8sRotateApplyCode;

// --- Helm code ---
const helmAgentCode = computed(() => {
  if (!props.keys) return "";
  const id = props.keys.rawApiKeyId ?? props.keys.apiKeyId ?? "";
  const sec = props.keys.rawApiKeySecret;
  const o = otlp.value;
  if (props.mode === "create") {
    const otlpComment = o.isGrpc
      ? "# OTLP export transport: gRPC + TLS (default, recommended)"
      : "# OTLP export transport: OTLP/HTTP + TLS (alternative)";
    return codeBlock(
      `HELM_CHART=telemetryflow/telemetryflow-agent

${otlpComment}
helm upgrade --install tfo-agent $HELM_CHART \\
  -n telemetryflow \\
  --create-namespace \\
  -f manifest/tfo-agent.values.yaml \\
  --set credentials.apiKeyId="${id}" \\
  --set credentials.apiKeySecret="${sec}" \\
  --set platform.endpoint="https://your-platform-host/api/v2" \\
  --set otlp.endpoint="${o.genericEndpoint}" \\
  --set otlp.protocol="${o.protocol}"`,
      "bash",
    );
  }
  return codeBlock(
    `HELM_CHART=telemetryflow/telemetryflow-agent

helm upgrade --install tfo-agent $HELM_CHART \\
  -n telemetryflow \\
  --reuse-values \\
  --set credentials.apiKeyId="${id}" \\
  --set credentials.apiKeySecret="${sec}"`,
    "bash",
  );
});

const helmCollectorCode = computed(() => {
  if (!props.keys) return "";
  const id = props.keys.rawApiKeyId ?? props.keys.apiKeyId ?? "";
  const sec = props.keys.rawApiKeySecret;
  if (props.mode === "create") {
    return codeBlock(
      `HELM_CHART=telemetryflow/telemetryflow-collector

helm upgrade --install tfo-collector $HELM_CHART \\
  -n telemetryflow \\
  --create-namespace \\
  -f manifest/tfo-collector.values.yaml \\
  --set credentials.apiKeyId="${id}" \\
  --set credentials.apiKeySecret="${sec}" \\
  --set platform.endpoint="https://your-platform-host"`,
      "bash",
    );
  }
  return codeBlock(
    `HELM_CHART=telemetryflow/telemetryflow-collector

helm upgrade --install tfo-collector $HELM_CHART \\
  -n telemetryflow \\
  --reuse-values \\
  --set credentials.apiKeyId="${id}" \\
  --set credentials.apiKeySecret="${sec}"`,
    "bash",
  );
});

const helmValuesCode = computed(() => {
  if (!props.keys) return "";
  const id = props.keys.rawApiKeyId ?? props.keys.apiKeyId ?? "";
  const sec = props.keys.rawApiKeySecret;
  const o = otlp.value;
  if (props.mode === "create") {
    const otlpComment = o.isGrpc
      ? "gRPC + TLS (default, recommended)"
      : "OTLP/HTTP + TLS (alternative)";
    return codeBlock(
      `# manifest/tfo-agent.values.yaml  (same structure for tfo-collector.values.yaml)
credentials:
  apiKeyId: "${id}"
  apiKeySecret: "${sec}"

platform:
  endpoint: "https://your-platform-host"

# OTLP export transport — ${otlpComment}
otlp:
  endpoint: "${o.genericEndpoint}"
  protocol: "${o.protocol}"
  tls:
    enabled: true
    skipVerify: false

image:
  tag: "${TFO_AGENT_VERSION}"   # use ${TFO_COLLECTOR_VERSION} for tfo-collector

replicaCount: 1`,
      "yaml",
    );
  }
  return codeBlock(
    `# Update credentials in manifest/tfo-agent.values.yaml
# and manifest/tfo-collector.values.yaml
credentials:
  apiKeyId: "${id}"
  apiKeySecret: "${sec}"`,
    "yaml",
  );
});

const helmRepoBlock = helmRepoCode;

// ==================== COPY HANDLER ====================
function copy(html: string) {
  copyToClipboard(rawOf(html));
  message.success(t("settings.apiKeys.guide.copied"));
}
</script>

<template>
  <div
    v-if="keys"
    class="guide-tabs-v"
  >
    <div class="guide-tab-nav">
      <div
        v-for="tab in guideTabs"
        :key="tab.value"
        class="guide-tab-item"
        :class="{ active: implGuideTab === tab.value }"
        @click="implGuideTab = tab.value"
      >
        <TfoIcon
          :icon="tab.icon"
          class="guide-tab-icon"
          width="16"
          height="16"
        />
        <span>{{ tab.label }}</span>
      </div>
    </div>
    <div class="guide-tab-body">
      <!-- OTLP transport toggle (gRPC default / HTTP alternative) -->
      <div
        v-if="showTransportToggle"
        class="transport-toggle"
      >
        <span class="transport-toggle__label">
          {{ t('settings.apiKeys.guide.transport.label') }}
        </span>
        <div
          class="transport-toggle__seg"
          role="radiogroup"
          :aria-label="t('settings.apiKeys.guide.transport.label')"
        >
          <button
            v-for="opt in transportOptions"
            :key="opt.value"
            type="button"
            role="radio"
            :aria-checked="otlpTransport === opt.value"
            class="transport-toggle__btn"
            :class="{ active: otlpTransport === opt.value }"
            @click="otlpTransport = opt.value"
          >
            <span>{{ opt.label }}</span>
            <span
              v-if="opt.value === 'grpc'"
              class="transport-toggle__badge"
            >{{ t('settings.apiKeys.guide.transport.recommended') }}</span>
          </button>
        </div>
        <NText
          depth="3"
          class="transport-toggle__hint"
        >
          {{ activeTransportHint }}
        </NText>
      </div>

      <!-- Installation -->
      <template v-if="implGuideTab === 'install'">
        <div class="install-platform-row">
          <NText
            depth="3"
            style="font-size: 12px; white-space: nowrap; line-height: 28px"
          >
            {{ t('settings.apiKeys.guide.platform') }}
          </NText>
          <TfoSelect
            v-model:value="implInstallPlatform"
            :options="installPlatformOptions"
            size="small"
            style="width: 300px"
          />
        </div>
        <div class="install-block-header">
          TFO Agent v{{ TFO_AGENT_VERSION }}
        </div>
        <div class="gcb-outer">
          <NTooltip placement="top-end">
            <template #trigger>
              <NButton
                class="gcb-copy-btn"
                size="tiny"
                quaternary
                @click.stop="copy(agentInstallCode)"
              >
                <template #icon>
                  <TfoIcon icon="carbon:copy" />
                </template>
              </NButton>
            </template>
            {{ t('common.copy') }}
          </NTooltip>
          <div
            class="guide-code-block"
            v-html="agentInstallCode"
          />
        </div>
        <div
          class="install-block-header"
          style="margin-top: 10px"
        >
          TFO Collector v{{ TFO_COLLECTOR_VERSION }}
        </div>
        <div class="gcb-outer">
          <NTooltip placement="top-end">
            <template #trigger>
              <NButton
                class="gcb-copy-btn"
                size="tiny"
                quaternary
                @click.stop="copy(collectorInstallCode)"
              >
                <template #icon>
                  <TfoIcon icon="carbon:copy" />
                </template>
              </NButton>
            </template>
            {{ t('common.copy') }}
          </NTooltip>
          <div
            class="guide-code-block"
            v-html="collectorInstallCode"
          />
        </div>
      </template>

      <!-- .env -->
      <template v-else-if="implGuideTab === 'env'">
        <NText
          depth="3"
          style="font-size: 12px; display: block; margin-bottom: 6px"
        >
          <template v-if="mode === 'create'">
            Add to <NText
              code
              style="font-size: 11px"
            >
              .env
            </NText> — TFO
            Agent &amp; TFO Collector share the same key vars:
          </template>
          <template v-else>
            Key ID unchanged — update Secret &amp; Encryption Key in
            <NText
              code
              style="font-size: 11px"
            >
              .env
            </NText>:
          </template>
        </NText>
        <div class="gcb-outer">
          <NTooltip placement="top-end">
            <template #trigger>
              <NButton
                class="gcb-copy-btn"
                size="tiny"
                quaternary
                @click.stop="copy(envCode)"
              >
                <template #icon>
                  <TfoIcon icon="carbon:copy" />
                </template>
              </NButton>
            </template>
            {{ t('common.copy') }}
          </NTooltip>
          <div
            class="guide-code-block"
            v-html="envCode"
          />
        </div>
      </template>

      <!-- Binary Run -->
      <template v-else-if="implGuideTab === 'binary'">
        <div class="install-platform-row">
          <NText
            depth="3"
            style="font-size: 12px; white-space: nowrap; line-height: 28px"
          >
            {{ t('settings.apiKeys.guide.platform') }}
          </NText>
          <TfoSelect
            v-model:value="implInstallPlatform"
            :options="installPlatformOptions"
            size="small"
            style="width: 300px"
          />
        </div>
        <div class="install-block-header">
          TFO Agent v{{ TFO_AGENT_VERSION }}
        </div>
        <div class="gcb-outer">
          <NTooltip placement="top-end">
            <template #trigger>
              <NButton
                class="gcb-copy-btn"
                size="tiny"
                quaternary
                @click.stop="copy(agentBinaryCode)"
              >
                <template #icon>
                  <TfoIcon icon="carbon:copy" />
                </template>
              </NButton>
            </template>
            {{ t('common.copy') }}
          </NTooltip>
          <div
            class="guide-code-block"
            v-html="agentBinaryCode"
          />
        </div>
        <div
          class="install-block-header"
          style="margin-top: 10px"
        >
          TFO Collector v{{ TFO_COLLECTOR_VERSION }}
        </div>
        <div class="gcb-outer">
          <NTooltip placement="top-end">
            <template #trigger>
              <NButton
                class="gcb-copy-btn"
                size="tiny"
                quaternary
                @click.stop="copy(collectorBinaryCode)"
              >
                <template #icon>
                  <TfoIcon icon="carbon:copy" />
                </template>
              </NButton>
            </template>
            {{ t('common.copy') }}
          </NTooltip>
          <div
            class="guide-code-block"
            v-html="collectorBinaryCode"
          />
        </div>
      </template>

      <!-- Docker CLI -->
      <template v-else-if="implGuideTab === 'dockercli'">
        <NText
          depth="3"
          style="font-size: 12px; display: block; margin-bottom: 6px"
        >
          Run containers directly with
          <NText
            code
            style="font-size: 11px"
          >
            docker run
          </NText>:
        </NText>
        <div class="install-block-header">
          TFO Agent v{{ TFO_AGENT_VERSION }}
        </div>
        <div class="gcb-outer">
          <NTooltip placement="top-end">
            <template #trigger>
              <NButton
                class="gcb-copy-btn"
                size="tiny"
                quaternary
                @click.stop="copy(agentDockerCliCode)"
              >
                <template #icon>
                  <TfoIcon icon="carbon:copy" />
                </template>
              </NButton>
            </template>
            {{ t('common.copy') }}
          </NTooltip>
          <div
            class="guide-code-block"
            v-html="agentDockerCliCode"
          />
        </div>
        <div
          class="install-block-header"
          style="margin-top: 10px"
        >
          TFO Collector v{{ TFO_COLLECTOR_VERSION }}
        </div>
        <div class="gcb-outer">
          <NTooltip placement="top-end">
            <template #trigger>
              <NButton
                class="gcb-copy-btn"
                size="tiny"
                quaternary
                @click.stop="copy(collectorDockerCliCode)"
              >
                <template #icon>
                  <TfoIcon icon="carbon:copy" />
                </template>
              </NButton>
            </template>
            {{ t('common.copy') }}
          </NTooltip>
          <div
            class="guide-code-block"
            v-html="collectorDockerCliCode"
          />
        </div>
      </template>

      <!-- docker-compose -->
      <template v-else-if="implGuideTab === 'docker'">
        <NText
          depth="3"
          style="font-size: 12px; display: block; margin-bottom: 6px"
        >
          <template v-if="mode === 'create'">
            Add to your
            <NText
              code
              style="font-size: 11px"
            >
              docker-compose.yml
            </NText>:
          </template>
          <template v-else>
            Update environment values in
            <NText
              code
              style="font-size: 11px"
            >
              docker-compose.yml
            </NText>:
          </template>
        </NText>
        <div class="gcb-outer">
          <NTooltip placement="top-end">
            <template #trigger>
              <NButton
                class="gcb-copy-btn"
                size="tiny"
                quaternary
                @click.stop="copy(dockerCode)"
              >
                <template #icon>
                  <TfoIcon icon="carbon:copy" />
                </template>
              </NButton>
            </template>
            {{ t('common.copy') }}
          </NTooltip>
          <div
            class="guide-code-block"
            v-html="dockerCode"
          />
        </div>
        <NText
          depth="3"
          style="font-size: 12px; display: block; margin: 10px 0 6px"
        >
          Or run directly with
          <NText
            code
            style="font-size: 11px"
          >
            docker run
          </NText>:
        </NText>
        <div class="install-block-header">
          TFO Agent v{{ TFO_AGENT_VERSION }}
        </div>
        <div class="gcb-outer">
          <NTooltip placement="top-end">
            <template #trigger>
              <NButton
                class="gcb-copy-btn"
                size="tiny"
                quaternary
                @click.stop="copy(agentDockerCliCode)"
              >
                <template #icon>
                  <TfoIcon icon="carbon:copy" />
                </template>
              </NButton>
            </template>
            {{ t('common.copy') }}
          </NTooltip>
          <div
            class="guide-code-block"
            v-html="agentDockerCliCode"
          />
        </div>
        <div
          class="install-block-header"
          style="margin-top: 10px"
        >
          TFO Collector v{{ TFO_COLLECTOR_VERSION }}
        </div>
        <div class="gcb-outer">
          <NTooltip placement="top-end">
            <template #trigger>
              <NButton
                class="gcb-copy-btn"
                size="tiny"
                quaternary
                @click.stop="copy(collectorDockerCliCode)"
              >
                <template #icon>
                  <TfoIcon icon="carbon:copy" />
                </template>
              </NButton>
            </template>
            {{ t('common.copy') }}
          </NTooltip>
          <div
            class="guide-code-block"
            v-html="collectorDockerCliCode"
          />
        </div>
      </template>

      <!-- Kubernetes -->
      <template v-else-if="implGuideTab === 'k8s'">
        <NText
          depth="3"
          style="font-size: 12px; display: block; margin-bottom: 6px"
        >
          <template v-if="mode === 'create'">
            Create a <NText
              code
              style="font-size: 11px"
            >
              Secret
            </NText> then
            reference with
            <NText
              code
              style="font-size: 11px"
            >
              envFrom
            </NText> in your
            Deployment:
          </template>
          <template v-else>
            Patch Secret
            <NText
              code
              style="font-size: 11px"
            >
              tfo-credentials
            </NText> then
            restart pods:
          </template>
        </NText>
        <div class="gcb-outer">
          <NTooltip placement="top-end">
            <template #trigger>
              <NButton
                class="gcb-copy-btn"
                size="tiny"
                quaternary
                @click.stop="copy(k8sCode)"
              >
                <template #icon>
                  <TfoIcon icon="carbon:copy" />
                </template>
              </NButton>
            </template>
            {{ t('common.copy') }}
          </NTooltip>
          <div
            class="guide-code-block"
            v-html="k8sCode"
          />
        </div>
      </template>

      <!-- Kubernetes Manifest -->
      <template v-else-if="implGuideTab === 'k8s-manifest'">
        <NText
          depth="3"
          style="font-size: 12px; display: block; margin-bottom: 6px"
        >
          <template v-if="mode === 'create'">
            {{ t('settings.apiKeys.guide.fullManifest') }}
          </template>
          <template v-else>
            {{ t('settings.apiKeys.guide.updateSecretManifest') }}
          </template>
        </NText>
        <div class="install-block-header">
          manifest/tfo-deployment.yaml
        </div>
        <div class="gcb-outer">
          <NTooltip placement="top-end">
            <template #trigger>
              <NButton
                class="gcb-copy-btn"
                size="tiny"
                quaternary
                @click.stop="copy(k8sManifestCode)"
              >
                <template #icon>
                  <TfoIcon icon="carbon:copy" />
                </template>
              </NButton>
            </template>
            {{ t('common.copy') }}
          </NTooltip>
          <div
            class="guide-code-block"
            v-html="k8sManifestCode"
          />
        </div>
        <div
          class="install-block-header"
          style="margin-top: 10px"
        >
          {{ mode === 'create' ? t('settings.apiKeys.guide.kubectlApply') : t('settings.apiKeys.guide.kubectlApplyRestart') }}
        </div>
        <div class="gcb-outer">
          <NTooltip placement="top-end">
            <template #trigger>
              <NButton
                class="gcb-copy-btn"
                size="tiny"
                quaternary
                @click.stop="copy(k8sApplyBlock)"
              >
                <template #icon>
                  <TfoIcon icon="carbon:copy" />
                </template>
              </NButton>
            </template>
            {{ t('common.copy') }}
          </NTooltip>
          <div
            class="guide-code-block"
            v-html="k8sApplyBlock"
          />
        </div>
      </template>

      <!-- Helm -->
      <template v-else-if="implGuideTab === 'helm'">
        <NText
          depth="3"
          style="font-size: 12px; display: block; margin-bottom: 6px"
        >
          <template v-if="mode === 'create'">
            Install via Helm — credentials passed as
            <NText
              code
              style="font-size: 11px"
            >
              --set
            </NText> flags or in
            <NText
              code
              style="font-size: 11px"
            >
              values.yaml
            </NText>:
          </template>
          <template v-else>
            Upgrade with rotated credentials using
            <NText
              code
              style="font-size: 11px"
            >
              --reuse-values
            </NText>:
          </template>
        </NText>
        <!-- Helm repo setup (create only) -->
        <template v-if="mode === 'create'">
          <div class="install-block-header">
            {{ t('settings.apiKeys.guide.addHelmRepo') }}
          </div>
          <div class="gcb-outer">
            <NTooltip placement="top-end">
              <template #trigger>
                <NButton
                  class="gcb-copy-btn"
                  size="tiny"
                  quaternary
                  @click.stop="copy(helmRepoBlock)"
                >
                  <template #icon>
                    <TfoIcon icon="carbon:copy" />
                  </template>
                </NButton>
              </template>
              {{ t('common.copy') }}
            </NTooltip>
            <div
              class="guide-code-block"
              v-html="helmRepoBlock"
            />
          </div>
        </template>
        <!-- TFO Agent -->
        <div
          class="install-block-header"
          :style="mode === 'create' ? 'margin-top: 10px' : ''"
        >
          TFO Agent v{{ TFO_AGENT_VERSION }}
        </div>
        <div class="gcb-outer">
          <NTooltip placement="top-end">
            <template #trigger>
              <NButton
                class="gcb-copy-btn"
                size="tiny"
                quaternary
                @click.stop="copy(helmAgentCode)"
              >
                <template #icon>
                  <TfoIcon icon="carbon:copy" />
                </template>
              </NButton>
            </template>
            {{ t('common.copy') }}
          </NTooltip>
          <div
            class="guide-code-block"
            v-html="helmAgentCode"
          />
        </div>
        <!-- TFO Collector -->
        <div
          class="install-block-header"
          style="margin-top: 10px"
        >
          TFO Collector v{{ TFO_COLLECTOR_VERSION }}
        </div>
        <div class="gcb-outer">
          <NTooltip placement="top-end">
            <template #trigger>
              <NButton
                class="gcb-copy-btn"
                size="tiny"
                quaternary
                @click.stop="copy(helmCollectorCode)"
              >
                <template #icon>
                  <TfoIcon icon="carbon:copy" />
                </template>
              </NButton>
            </template>
            {{ t('common.copy') }}
          </NTooltip>
          <div
            class="guide-code-block"
            v-html="helmCollectorCode"
          />
        </div>
        <!-- values.yaml -->
        <div
          class="install-block-header"
          style="margin-top: 10px"
        >
          values.yaml
        </div>
        <div class="gcb-outer">
          <NTooltip placement="top-end">
            <template #trigger>
              <NButton
                class="gcb-copy-btn"
                size="tiny"
                quaternary
                @click.stop="copy(helmValuesCode)"
              >
                <template #icon>
                  <TfoIcon icon="carbon:copy" />
                </template>
              </NButton>
            </template>
            {{ t('common.copy') }}
          </NTooltip>
          <div
            class="guide-code-block"
            v-html="helmValuesCode"
          />
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/settings/api-keys/components/ApiKeyImplementationGuide.scss"></style>
