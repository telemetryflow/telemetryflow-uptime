import { ref, computed } from "vue";
import { useI18n } from "vue-i18n";
import DOMPurify from "dompurify";
import { config } from "@/config";
import { rt } from "@/config/runtime";

// codeBlock() output is bound with `v-html`. `_esc` escapes &/</> before the
// syntax highlighter runs, so tag injection via the API-key value is already
// blocked; as defense-in-depth the assembled markup is passed through DOMPurify
// constrained to exactly the tags/attrs the renderer emits.
const CODEBLOCK_SANITIZE = {
  ALLOWED_TAGS: ["div", "pre", "span"],
  ALLOWED_ATTR: ["class"],
};

// ─── Types ────────────────────────────────────────────────────────────────────

export type ImplGuideTab =
  | "install"
  | "env"
  | "binary"
  | "dockercli"
  | "docker"
  | "k8s"
  | "k8s-manifest"
  | "helm";

export type InstallPlatform = "deb" | "rpm" | "tar" | "win" | "mac" | "docker";

// OTLP export transport the Agent uses to reach the Collector/Platform.
// gRPC (:4317) is the secure-by-default/recommended transport; HTTP (:4318) is
// the OTLP/HTTP alternative. Both run over TLS and use the same API-key auth.
export type OtlpTransport = "grpc" | "http";

// ─── Service Versions ─────────────────────────────────────────────────────────
// Dynamic: resolved from runtime/build-time env (per-deployment override without
// rebuild) with the current release values as fallbacks.
export const TFO_AGENT_VERSION     = rt("TELEMETRYFLOW_AGENT_VERSION", "1.3.8");
export const TFO_COLLECTOR_VERSION = rt("TELEMETRYFLOW_COLLECTOR_VERSION", "1.4.0");

// Platform API endpoint shown in the install snippets. config.apiUrl is empty on
// same-origin deployments (rt('TELEMETRYFLOW_API_URL') with no value), which
// rendered `TELEMETRYFLOW_API_ENDPOINT=` blank — fall back to the current origin
// so the copy-paste command always carries a real, non-empty endpoint.
const PLATFORM_API_ENDPOINT =
  config.apiUrl ||
  (typeof window !== "undefined" ? window.location.origin : "https://<platform-host>");

export type KeyParams = {
  rawApiKeyId?: string;
  rawApiKeySecret: string;
  rawEncryptKey: string;
  apiKeyId?: string;
};

// ─── Tab / platform configs ───────────────────────────────────────────────────

// Icon/value pairing for the guide tabs (labels are translated at call-time in
// the composable so they stay reactive to locale changes).
const GUIDE_TAB_META = [
  { value: "install"      as const, icon: "carbon:download",   labelKey: "install" },
  { value: "env"          as const, icon: "carbon:document",   labelKey: "env" },
  { value: "binary"       as const, icon: "carbon:terminal",   labelKey: "binary" },
  { value: "dockercli"    as const, icon: "logos:docker-icon", labelKey: "dockercli" },
  { value: "docker"       as const, icon: "logos:docker-icon", labelKey: "docker" },
  { value: "k8s"          as const, icon: "logos:kubernetes",  labelKey: "k8s" },
  { value: "k8s-manifest" as const, icon: "logos:kubernetes",  labelKey: "k8sManifest" },
  { value: "helm"         as const, icon: "logos:helm",        labelKey: "helm" },
];

const INSTALL_PLATFORM_META = [
  { value: "deb"    as const, labelKey: "deb" },
  { value: "rpm"    as const, labelKey: "rpm" },
  { value: "tar"    as const, labelKey: "tar" },
  { value: "win"    as const, labelKey: "win" },
  { value: "mac"    as const, labelKey: "mac" },
  { value: "docker" as const, labelKey: "docker" },
];

// ─── HTML escape ──────────────────────────────────────────────────────────────

export function _esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

// ─── Syntax highlighters ──────────────────────────────────────────────────────

export function _hlBash(line: string): string {
  if (!line.trim()) return line;
  if (line.trim().startsWith("#"))
    return `<span class="hl-comment">${line}</span>`;
  return (
    line
      .replace(
        /(["'])(?:(?!\1)[^\\]|\\.)*?\1/g,
        (m) => `<span class="hl-string">${m}</span>`,
      )
      .replace(
        /\b([A-Z_][A-Z0-9_]*)(?==)/g,
        (m) => `<span class="hl-envkey">${m}</span>`,
      )
      .replace(
        /\b(sudo|curl|tar|cd|export|docker|kubectl|dpkg|rpm|systemctl|tee|mv|chmod|apt|mkdir|cp|helm|Invoke-WebRequest|Expand-Archive|Set-Variable)\b/g,
        (m) => `<span class="hl-keyword">${m}</span>`,
      )
      .replace(/((?:^|\s)(--?[a-zA-Z][-a-zA-Z0-9]*))/g, (_, full, flag) =>
        full.replace(flag, `<span class="hl-flag">${flag}</span>`),
      )
      .replace(/(\\)$/g, '<span class="hl-op">\\</span>')
  );
}

export function _hlYaml(line: string): string {
  if (!line.trim()) return line;
  if (line.trim().startsWith("#"))
    return `<span class="hl-comment">${line}</span>`;
  if (line.trim() === "---")
    return `<span class="hl-comment">${line}</span>`;
  const kv = line.match(/^(\s*)([\w.\-/]+)(\s*:\s*)(.*)$/);
  if (kv) {
    const [, indent, key, sep, val] = kv;
    const valHtml = val ? `<span class="hl-string">${val}</span>` : "";
    return `${indent}<span class="hl-yamlkey">${key}</span>${sep}${valHtml}`;
  }
  const li = line.match(/^(\s*-\s+)(.*)$/);
  if (li) return `${li[1]}<span class="hl-string">${li[2]}</span>`;
  return line;
}

export function _hlEnv(line: string): string {
  if (!line.trim()) return line;
  if (line.trim().startsWith("#"))
    return `<span class="hl-comment">${line}</span>`;
  const m = line.match(/^([A-Z_][A-Z0-9_]*)(\s*=\s*)(.*)$/);
  if (m)
    return `<span class="hl-envkey">${m[1]}</span>${m[2]}<span class="hl-string">${m[3]}</span>`;
  return line;
}

// ─── Core code block renderer ─────────────────────────────────────────────────

export function codeBlock(
  code: string,
  lang: "bash" | "yaml" | "env" = "bash",
): string {
  const lines = code.split("\n");
  const hl = lang === "yaml" ? _hlYaml : lang === "env" ? _hlEnv : _hlBash;
  const nums = lines.map((_, i) => `<span>${i + 1}</span>`).join("");
  const content = lines.map((line) => hl(_esc(line))).join("\n");
  return DOMPurify.sanitize(
    `<div class="gcb-wrap"><div class="gcb-gutter">${nums}</div><pre class="gcb-code">${content}</pre></div>`,
    CODEBLOCK_SANITIZE,
  );
}

// Strips HTML tags + decodes entities — used to get plain text for clipboard
export function rawOf(html: string): string {
  const m = html.match(/<pre class="gcb-code">([\s\S]*?)<\/pre>/);
  const inner = m ? m[1] : html;

  const container = document.createElement("div");
  container.innerHTML = inner;
  return container.textContent ?? "";
}

// ─── Code generators ──────────────────────────────────────────────────────────

export function installCode(
  platform: InstallPlatform,
  service: "agent" | "collector",
  keys: KeyParams,
): string {
  const id  = keys.rawApiKeyId ?? keys.apiKeyId ?? "";
  const sec = keys.rawApiKeySecret;
  const isAgent = service === "agent";
  const ver    = isAgent ? TFO_AGENT_VERSION : TFO_COLLECTOR_VERSION;
  const svc    = isAgent ? "tfo-agent" : "tfo-collector";
  // Published Docker image + macOS DMG volume name (match the CI release.yml).
  const image  = `telemetryflow/telemetryflow-${service}`;
  const vol    = isAgent ? "TelemetryFlow Agent" : "TelemetryFlow Collector";
  const endVar = isAgent ? "TELEMETRYFLOW_API_ENDPOINT" : "TELEMETRYFLOW_ENDPOINT";
  const ghBase = `https://github.com/telemetryflow/telemetryflow-${service}/releases/download/v${ver}`;
  let code = "";
  if (platform === "deb") {
    const arch    = `${svc}_${ver}_amd64.deb`;
    const archAlt = `${svc}_${ver}_arm64.deb`;
    code = `# Download — arm64: ${archAlt}\ncurl -LO ${ghBase}/${arch}\nsudo dpkg -i ${arch}\n\nsudo tee /etc/${svc}/${svc}.env > /dev/null <<EOF\nTELEMETRYFLOW_API_KEY_ID=${id}\nTELEMETRYFLOW_API_KEY_SECRET=${sec}\n${endVar}=${PLATFORM_API_ENDPOINT}\nEOF\n\nsudo systemctl enable --now ${svc}`;
  } else if (platform === "rpm") {
    const arch    = `${svc}-${ver}-1.x86_64.rpm`;
    const archAlt = `${svc}-${ver}-1.aarch64.rpm`;
    code = `# Download — aarch64: ${archAlt}\ncurl -LO ${ghBase}/${arch}\nsudo rpm -i ${arch}\n\nsudo tee /etc/${svc}/${svc}.env > /dev/null <<EOF\nTELEMETRYFLOW_API_KEY_ID=${id}\nTELEMETRYFLOW_API_KEY_SECRET=${sec}\n${endVar}=${PLATFORM_API_ENDPOINT}\nEOF\n\nsudo systemctl enable --now ${svc}`;
  } else if (platform === "tar") {
    const arch    = `${svc}-${ver}-linux-amd64.tar.gz`;
    const archAlt = `${svc}-${ver}-linux-arm64.tar.gz`;
    code = `# Download — arm64: ${archAlt}\ncurl -LO ${ghBase}/${arch}\ntar -xzf ${arch}\nsudo mv ${svc} /usr/local/bin/${svc} && sudo chmod +x /usr/local/bin/${svc}\n\n# Run with credentials\nTELEMETRYFLOW_API_KEY_ID="${id}" \\\nTELEMETRYFLOW_API_KEY_SECRET="${sec}" \\\n${endVar}="${PLATFORM_API_ENDPOINT}" \\\n${svc} start`;
  } else if (platform === "win") {
    const zip = `${svc}-${ver}-windows-amd64.zip`;
    const dir = isAgent ? "TFO-Agent" : "TFO-Collector";
    code = `$url = "${ghBase}/${zip}"\nInvoke-WebRequest -Uri $url -OutFile ${svc}.zip\nExpand-Archive ${svc}.zip -DestinationPath "C:\\Program Files\\${dir}" -Force\n\n[System.Environment]::SetEnvironmentVariable("TELEMETRYFLOW_API_KEY_ID","${id}","Machine")\n[System.Environment]::SetEnvironmentVariable("TELEMETRYFLOW_API_KEY_SECRET","${sec}","Machine")\n[System.Environment]::SetEnvironmentVariable("${endVar}","${PLATFORM_API_ENDPOINT}","Machine")\n\ncd "C:\\Program Files\\${dir}"; .\\install.ps1`;
  } else if (platform === "mac") {
    const tarball = `${svc}-${ver}-darwin-arm64.tar.gz`;
    const dmg     = `${svc}-${ver}-darwin-arm64.dmg`;
    code = `# Apple Silicon (arm64) shown — for Intel, replace arm64 with amd64\n\n# ── Option A — CLI tarball (servers / headless) ──\ncurl -LO ${ghBase}/${tarball}\ntar -xzf ${tarball}\nexport TELEMETRYFLOW_API_KEY_ID="${id}"\nexport TELEMETRYFLOW_API_KEY_SECRET="${sec}"\nexport ${endVar}="${PLATFORM_API_ENDPOINT}"\nsudo ./install.sh\n\n# ── Option B — DMG (graphical installer) ──\ncurl -LO ${ghBase}/${dmg}\nhdiutil attach ${dmg}\nsudo "/Volumes/${vol} ${ver}/install.sh"\nhdiutil detach "/Volumes/${vol} ${ver}"`;
  } else if (platform === "docker") {
    const ports = isAgent ? "" : "\n  -p 4317:4317 -p 4318:4318 \\";
    code = `docker run -d \\\n  --name ${svc} \\\n  --restart unless-stopped \\${ports}\n  -e TELEMETRYFLOW_API_KEY_ID="${id}" \\\n  -e TELEMETRYFLOW_API_KEY_SECRET="${sec}" \\\n  -e ${endVar}="${PLATFORM_API_ENDPOINT}" \\\n  ${image}:${ver}`;
  }
  return codeBlock(code, "bash");
}

export function binaryCode(
  platform: InstallPlatform,
  service: "agent" | "collector",
  keys: KeyParams,
): string {
  const id  = keys.rawApiKeyId ?? keys.apiKeyId ?? "";
  const sec = keys.rawApiKeySecret;
  const isAgent = service === "agent";
  const ver    = isAgent ? TFO_AGENT_VERSION : TFO_COLLECTOR_VERSION;
  const svc    = isAgent ? "tfo-agent" : "tfo-collector";
  const image  = `telemetryflow/telemetryflow-${service}`;
  const endVar = isAgent ? "TELEMETRYFLOW_API_ENDPOINT" : "TELEMETRYFLOW_ENDPOINT";
  let code = "";
  if (["deb", "rpm", "tar"].includes(platform)) {
    code = `# Run ${svc} directly (binary must already be installed/extracted)\nTELEMETRYFLOW_API_KEY_ID="${id}" \\\nTELEMETRYFLOW_API_KEY_SECRET="${sec}" \\\n${endVar}="${PLATFORM_API_ENDPOINT}" \\\n${svc} start`;
  } else if (platform === "win") {
    code = `# PowerShell — set vars then run\n$env:TELEMETRYFLOW_API_KEY_ID = "${id}"\n$env:TELEMETRYFLOW_API_KEY_SECRET = "${sec}"\n$env:${endVar} = "${PLATFORM_API_ENDPOINT}"\n.\\${svc}.exe start`;
  } else if (platform === "mac") {
    code = `# Run ${svc} directly\nexport TELEMETRYFLOW_API_KEY_ID="${id}"\nexport TELEMETRYFLOW_API_KEY_SECRET="${sec}"\nexport ${endVar}="${PLATFORM_API_ENDPOINT}"\n./${svc} start`;
  } else if (platform === "docker") {
    const ports = isAgent ? "" : "\n  -p 4317:4317 -p 4318:4318 \\";
    code = `docker run -d \\\n  --name ${svc} \\\n  --restart unless-stopped \\${ports}\n  -e TELEMETRYFLOW_API_KEY_ID="${id}" \\\n  -e TELEMETRYFLOW_API_KEY_SECRET="${sec}" \\\n  -e ${endVar}="${PLATFORM_API_ENDPOINT}" \\\n  ${image}:${ver}`;
  }
  return codeBlock(code, "bash");
}

export function dockerCliCode(
  service: "agent" | "collector",
  keys: KeyParams,
): string {
  const id  = keys.rawApiKeyId ?? keys.apiKeyId ?? "";
  const sec = keys.rawApiKeySecret;
  const isAgent = service === "agent";
  const ver    = isAgent ? TFO_AGENT_VERSION : TFO_COLLECTOR_VERSION;
  const svc    = isAgent ? "telemetryflow-agent" : "telemetryflow-collector";
  const endVar = isAgent ? "TELEMETRYFLOW_API_ENDPOINT" : "TELEMETRYFLOW_ENDPOINT";
  const ports  = isAgent ? "" : "\n  -p 4317:4317 -p 4318:4318 \\";
  const code = `docker run -d \\\n  --name ${svc} \\\n  --restart unless-stopped \\${ports}\n  -e TELEMETRYFLOW_API_KEY_ID="${id}" \\\n  -e TELEMETRYFLOW_API_KEY_SECRET="${sec}" \\\n  -e ${endVar}="${PLATFORM_API_ENDPOINT}" \\\n  telemetryflow/${svc}:${ver}`;
  return codeBlock(code, "bash");
}

// Static code blocks (no reactive keys needed)
export const helmRepoCode = codeBlock(
  `# Add TelemetryFlow Helm repo (first time only)
helm repo add telemetryflow https://charts.telemetryflow.io
helm repo update`,
  "bash",
);

export const k8sApplyCode = codeBlock(
  `# Save the manifest above as manifest/tfo-deployment.yaml, then:
kubectl apply -f manifest/tfo-deployment.yaml

# Verify Secret was created
kubectl get secret tfo-credentials -n telemetryflow

# Verify Agent & Collector pods are running
kubectl get pods -n telemetryflow`,
  "bash",
);

export const k8sRotateApplyCode = codeBlock(
  `# Apply updated Secret manifest
kubectl apply -f manifest/tfo-credentials.yaml

# Restart pods to pick up new credentials
kubectl rollout restart deployment/tfo-agent -n telemetryflow
kubectl rollout restart deployment/tfo-collector -n telemetryflow

# Verify rollout status
kubectl rollout status deployment/tfo-agent -n telemetryflow
kubectl rollout status deployment/tfo-collector -n telemetryflow`,
  "bash",
);

// ─── Composable ───────────────────────────────────────────────────────────────

export function useApiKeyGuide() {
  const { t } = useI18n();
  const implGuideTab = ref<ImplGuideTab>("install");
  const implInstallPlatform = ref<InstallPlatform>("deb");
  // gRPC is the default/recommended OTLP transport (secure-by-default).
  const otlpTransport = ref<OtlpTransport>("grpc");

  const transportOptions = computed(() => [
    {
      value: "grpc" as const,
      label: t("settings.apiKeys.guide.transport.grpc"),
      hint: t("settings.apiKeys.guide.transport.grpcHint"),
    },
    {
      value: "http" as const,
      label: t("settings.apiKeys.guide.transport.http"),
      hint: t("settings.apiKeys.guide.transport.httpHint"),
    },
  ]);

  const guideTabs = computed(() =>
    GUIDE_TAB_META.map((m) => ({
      label: t(`settings.apiKeys.guide.tabs.${m.labelKey}`),
      value: m.value,
      icon: m.icon,
    })),
  );

  const installPlatformOptions = computed(() =>
    INSTALL_PLATFORM_META.map((m) => ({
      label: t(`settings.apiKeys.guide.os.${m.labelKey}`),
      value: m.value,
    })),
  );

  function resetGuide() {
    implGuideTab.value = "install";
    implInstallPlatform.value = "deb";
    otlpTransport.value = "grpc";
  }

  return {
    implGuideTab,
    implInstallPlatform,
    otlpTransport,
    transportOptions,
    guideTabs,
    installPlatformOptions,
    rawOf,
    codeBlock,
    installCode,
    binaryCode,
    dockerCliCode,
    helmRepoCode,
    k8sApplyCode,
    k8sRotateApplyCode,
    resetGuide,
  };
}
