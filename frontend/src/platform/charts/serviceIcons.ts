// =============================================================================
// Service / technology node-graph icons — brand logos for the node graphs.
//
// Resolves a node (by type + name) to a real technology logo — programming
// languages, datastores, message brokers, Kubernetes/containers, cloud
// providers, CI/CD and DevOps tooling, observability — using the app's OFFLINE
// Iconify collections (`logos:` / `simple-icons:`, lazy-loaded via
// `ensureIconCollection`). No network, no CDN.
//
// EFFICIENCY (the key design goal): every resolved icon is rasterised to an
// HTMLImageElement exactly ONCE and kept in a module-level (GLOBAL) cache keyed
// by icon name — shared across every graph instance, every node and every
// re-mount. Node icon identification is then an O(1) Map lookup; the SVG→image
// work never repeats. First use of a new icon loads its collection + rasterises
// asynchronously and fires `onReady` so the canvas can repaint.
// =============================================================================

import { getIcon } from "@iconify/vue";
import { ensureIconCollection } from "@/platform/icons/offline-icons";
import { getDeviceColor } from "@/platform/charts/deviceIcons";

// ── Keyword → logo registry ──────────────────────────────────────────────────
// Matched against a node's `type` + `name` (lower-cased), longest/most-specific
// keyword first. A node like "web-store-mongo" → `mongo` → logos:mongodb-icon.
// Unmatched nodes fall back to the hand-drawn device icon (see deviceIcons.ts).
interface IconRule {
  /** Keywords to look for in the node's type/name (lower-case). */
  keys: string[];
  /** Iconify icon name (a bundled offline collection: logos / simple-icons). */
  icon: string;
}

const SERVICE_ICON_RULES: IconRule[] = [
  // ── Programming languages / runtimes ──────────────────────────────────────
  { keys: ["golang", "go-service", "-go-", "go "], icon: "logos:go" },
  { keys: ["python", "py-", "django", "flask", "fastapi"], icon: "logos:python" },
  { keys: ["nodejs", "node-", "node.js", "express", "nestjs", "nest-"], icon: "logos:nodejs-icon" },
  { keys: ["typescript", "ts-node"], icon: "logos:typescript-icon" },
  { keys: ["javascript", "js-"], icon: "logos:javascript" },
  { keys: ["java-", "springboot", "spring-boot", "spring", "jvm"], icon: "logos:java" },
  { keys: ["kotlin"], icon: "logos:kotlin-icon" },
  { keys: ["scala"], icon: "logos:scala" },
  { keys: ["dotnet", ".net", "csharp", "c-sharp", "aspnet"], icon: "logos:dotnet" },
  { keys: ["rust", "-rs-", "actix", "axum"], icon: "logos:rust" },
  { keys: ["ruby", "rails"], icon: "logos:ruby" },
  { keys: ["php", "laravel", "symfony"], icon: "logos:php" },
  { keys: ["elixir", "phoenix"], icon: "simple-icons:elixir" },
  { keys: ["swift"], icon: "logos:swift" },
  { keys: ["c-plus", "cpp", "c++"], icon: "logos:c-plusplus" },

  // ── Web / frontend frameworks ──────────────────────────────────────────────
  { keys: ["react"], icon: "logos:react" },
  { keys: ["vue", "nuxt"], icon: "logos:vue" },
  { keys: ["angular"], icon: "logos:angular-icon" },
  { keys: ["next-", "nextjs", "next.js"], icon: "logos:nextjs-icon" },

  // ── Datastores ─────────────────────────────────────────────────────────────
  { keys: ["postgres", "postgresql", "pgsql", "pg-"], icon: "logos:postgresql" },
  { keys: ["clickhouse"], icon: "simple-icons:clickhouse" },
  { keys: ["mariadb"], icon: "logos:mariadb-icon" },
  { keys: ["mysql"], icon: "logos:mysql-icon" },
  { keys: ["mongo", "mongodb", "documentdb"], icon: "logos:mongodb-icon" },
  { keys: ["valkey"], icon: "logos:redis" },
  { keys: ["redis"], icon: "logos:redis" },
  { keys: ["memcache", "memcached"], icon: "logos:memcached" },
  { keys: ["cassandra", "scylla"], icon: "logos:cassandra" },
  { keys: ["cockroach"], icon: "simple-icons:cockroachlabs" },
  { keys: ["elastic", "elasticsearch"], icon: "logos:elasticsearch" },
  { keys: ["opensearch"], icon: "logos:opensearch-icon" },
  { keys: ["influx", "influxdb"], icon: "logos:influxdb-icon" },
  { keys: ["neo4j"], icon: "logos:neo4j" },
  { keys: ["sqlite"], icon: "logos:sqlite" },
  { keys: ["mssql", "sqlserver", "sql-server"], icon: "simple-icons:microsoftsqlserver" },
  { keys: ["oracle"], icon: "logos:oracle" },
  { keys: ["dynamodb", "dynamo"], icon: "logos:aws-dynamodb" },

  // ── Message brokers / streaming / queues ───────────────────────────────────
  { keys: ["kafka"], icon: "logos:kafka-icon" },
  { keys: ["rabbitmq", "rabbit"], icon: "logos:rabbitmq-icon" },
  { keys: ["nats"], icon: "logos:nats-icon" },
  { keys: ["pulsar"], icon: "simple-icons:apachepulsar" },
  { keys: ["sqs"], icon: "logos:aws-sqs" },
  { keys: ["pubsub", "pub-sub"], icon: "logos:google-cloud" },

  // ── Kubernetes / containers / service mesh / proxies ───────────────────────
  { keys: ["kubernetes", "k8s", "kube-", "kubelet"], icon: "logos:kubernetes" },
  { keys: ["helm"], icon: "logos:helm" },
  { keys: ["istio"], icon: "simple-icons:istio" },
  { keys: ["envoy"], icon: "logos:envoyproxy" },
  { keys: ["containerd"], icon: "simple-icons:containerd" },
  { keys: ["podman"], icon: "simple-icons:podman" },
  { keys: ["docker", "container"], icon: "logos:docker-icon" },
  { keys: ["nginx"], icon: "logos:nginx" },
  { keys: ["traefik"], icon: "simple-icons:traefikproxy" },

  // ── Cloud providers ────────────────────────────────────────────────────────
  { keys: ["aws", "amazon", "ec2", "s3", "lambda", "rds", "elb", "eks"], icon: "logos:aws" },
  { keys: ["gcp", "google-cloud", "gke", "bigquery"], icon: "logos:google-cloud" },
  { keys: ["azure", "aks"], icon: "logos:microsoft-azure" },
  { keys: ["digitalocean", "digital-ocean"], icon: "logos:digital-ocean-icon" },
  { keys: ["cloudflare"], icon: "logos:cloudflare-icon" },
  { keys: ["alibaba", "aliyun"], icon: "simple-icons:alibabacloud" },

  // ── CI/CD & DevOps / IaC / secrets ─────────────────────────────────────────
  { keys: ["jenkins"], icon: "logos:jenkins" },
  { keys: ["gitlab"], icon: "logos:gitlab" },
  { keys: ["github-action", "github"], icon: "logos:github-actions" },
  { keys: ["argocd", "argo-cd", "argo"], icon: "logos:argo" },
  { keys: ["fluxcd", "flux"], icon: "logos:flux" },
  { keys: ["circleci", "circle-ci"], icon: "logos:circleci" },
  { keys: ["drone-ci", "droneci"], icon: "logos:drone" },
  { keys: ["terraform"], icon: "logos:terraform-icon" },
  { keys: ["ansible"], icon: "logos:ansible" },
  { keys: ["pulumi"], icon: "logos:pulumi-icon" },
  { keys: ["vault"], icon: "logos:vault-icon" },
  { keys: ["consul"], icon: "logos:consul" },

  // ── Observability ──────────────────────────────────────────────────────────
  { keys: ["prometheus"], icon: "logos:prometheus" },
  { keys: ["grafana"], icon: "logos:grafana" },
  { keys: ["opentelemetry", "otel", "otlp", "collector"], icon: "logos:opentelemetry-icon" },
  { keys: ["jaeger"], icon: "simple-icons:jaeger" },
  { keys: ["loki"], icon: "logos:grafana" },
  { keys: ["fluentd", "fluent-bit", "fluentbit"], icon: "simple-icons:fluentd" },
  { keys: ["sentry"], icon: "logos:sentry-icon" },
];

/**
 * Resolve a node (type + optional name) to a technology logo icon name, or null
 * when nothing matches (caller falls back to the generic device icon).
 */
export function resolveServiceIconName(type: string, name?: string): string | null {
  const hay = `${type ?? ""} ${name ?? ""}`.toLowerCase();
  for (const rule of SERVICE_ICON_RULES) {
    if (rule.keys.some((k) => hay.includes(k))) return rule.icon;
  }
  return null;
}

// ── GLOBAL rasterised-image cache (shared across all graphs) ──────────────────
const imageCache = new Map<string, HTMLImageElement>();
const failed = new Set<string>();
const inflight = new Map<string, Promise<void>>();

async function rasterise(iconName: string, tint?: string): Promise<HTMLImageElement | null> {
  const prefix = iconName.split(":")[0];
  await ensureIconCollection(prefix); // lazy-load the offline collection (once)
  const data = getIcon(iconName);
  if (!data) return null;
  const w = data.width || 24;
  const h = data.height || 24;
  const left = data.left || 0;
  const top = data.top || 0;
  // Setting fill/color on the root tints MONOCHROME glyphs (simple-icons, which
  // have no per-path fill → inherit it) while full-colour `logos:` icons keep
  // their explicit per-path fills. So one node icon is always colourful, never
  // flat black — matching the Datadog network-map look.
  const paint = tint ? ` fill="${tint}" color="${tint}"` : "";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${left} ${top} ${w} ${h}"${paint}>${data.body}</svg>`;
  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

/**
 * Return the cached, ready-to-draw <img> for a service logo, or `undefined` if
 * it isn't rasterised yet. On a cache miss the icon loads asynchronously (once);
 * `onReady` fires when it becomes available so the canvas can repaint. Safe to
 * call every frame — it's an O(1) Map lookup after the first load.
 */
export function getServiceIconImage(
  iconName: string,
  tint?: string,
  onReady?: () => void,
): HTMLImageElement | undefined {
  const key = tint ? `${iconName}|${tint}` : iconName;
  const cached = imageCache.get(key);
  if (cached) return cached;
  if (failed.has(key)) return undefined;

  if (!inflight.has(key)) {
    const p = rasterise(iconName, tint)
      .then((img) => {
        if (img) {
          imageCache.set(key, img);
          onReady?.();
        } else {
          failed.add(key);
        }
      })
      .catch(() => {
        failed.add(key);
      })
      .finally(() => {
        inflight.delete(key);
      });
    inflight.set(key, p);
  } else if (onReady) {
    inflight.get(key)!.then(() => {
      if (imageCache.has(key)) onReady();
    });
  }
  return undefined;
}

/**
 * Convenience resolver for a graph node: returns the cached service logo image
 * if the node maps to a known technology, else `undefined` (caller uses the
 * generic device icon). `onReady` repaints the canvas when a logo finishes
 * loading.
 */
export function getNodeServiceIcon(
  type: string,
  name: string | undefined,
  onReady?: () => void,
): HTMLImageElement | undefined {
  const iconName = resolveServiceIconName(type, name);
  if (!iconName) return undefined;
  // Tint monochrome glyphs with the node type's accent colour so the icon is
  // always colourful; full-colour brand logos ignore the tint.
  return getServiceIconImage(iconName, getDeviceColor(type), onReady);
}
