// nodeIconResolver.ts — maps a node-graph node to a contextual icon (the tech /
// resource it represents) and rasterises that icon to an <img> for canvas
// drawImage. Icons come from the app's OFFLINE iconify collections (carbon eager,
// logos/simple-icons lazy) + the bundled custom carbon set — no network.
//
// Resolution is by keyword over the node's `kind` + `label` (the node model only
// carries those). Loading is async + cached; a load notifies subscribers so a
// static node graph repaints when the icon arrives (animated graphs pick it up on
// the next frame automatically).

import { getIcon } from "@iconify/vue";
import { getIconSvg, hasBundledIcon } from "@/platform/icons/icon-svg";
import { ensureIconCollection, isCollectionReady } from "@/platform/icons/offline-icons";
import { hasLocalNodeIcon, localNodeIconSvg } from "./nodeIconSvgs";
import type { NodeGraphNode } from "./nodeGraphRenderer";

// Uniform tint for every node icon → one consistent ("identik") look across the
// curated monochrome brand glyphs (simple-icons) and the carbon generics. The
// renderer always paints icons on a light inner disc, so slate reads on both
// light and dark node bodies.
const ICON_TINT = "#334155";

// ── keyword → icon map ───────────────────────────────────────────────────────
// First match wins; checked against `${kind} ${label}` lowercased. Brand techs
// resolve to the curated LOCAL simple-icons set (offline, instant); generic
// infra/platform entities use the eager bundled carbon set.
const ICON_RULES: Array<[RegExp, string]> = [
  // databases
  [/postgres|postgre|pgsql|aurora.?pg|timescale|cockroach/, "simple-icons:postgresql"],
  [/mariadb/, "simple-icons:mariadb"],
  [/mysql|percona|aurora.?mysql/, "simple-icons:mysql"],
  [/mongo/, "simple-icons:mongodb"],
  [/redis/, "simple-icons:redis"],
  [/valkey/, "carbon:data-base"],
  [/memcache/, "carbon:data-base-alt"],
  [/clickhouse/, "simple-icons:clickhouse"],
  [/elasticsearch|\belastic\b/, "simple-icons:elasticsearch"],
  [/opensearch/, "simple-icons:opensearch"],
  [/dynamo/, "simple-icons:amazondynamodb"],
  [/cassandra|scylla/, "simple-icons:apachecassandra"],
  [/sqlite/, "simple-icons:sqlite"],
  [/\bmssql|sql.?server/, "simple-icons:microsoftsqlserver"],
  [/\brds\b|aurora/, "simple-icons:amazonrds"],
  [/\bdb\b|database|datastore/, "carbon:data-base"],
  // messaging / streaming
  [/kafka|confluent/, "simple-icons:apachekafka"],
  [/rabbit/, "simple-icons:rabbitmq"],
  [/\bnats\b|jetstream/, "simple-icons:natsdotio"],
  [/mqtt/, "simple-icons:mqtt"],
  [/pub.?sub|pubsub/, "simple-icons:googlepubsub"],
  [/queue|broker|topic|consumer/, "carbon:queued"],
  // languages / frameworks / runtimes
  [/laravel/, "simple-icons:laravel"],
  [/\bphp\b/, "simple-icons:php"],
  [/rails|ruby/, "simple-icons:ruby"],
  [/spring.?boot/, "simple-icons:springboot"],
  [/spring|\bjava\b|jvm|kotlin|\bjdk\b/, "simple-icons:openjdk"],
  [/golang|\bgo-|\bgo\b/, "simple-icons:go"],
  [/node\.?js|nodejs|express|nest/, "simple-icons:nodedotjs"],
  [/django|flask|fastapi|python|\bpy\b/, "simple-icons:python"],
  [/\.net|dotnet|csharp|c#/, "simple-icons:dotnet"],
  [/\brust\b/, "simple-icons:rust"],
  [/react|frontend|\bspa\b/, "simple-icons:react"],
  // observability / service mesh / infra tools
  [/prometheus/, "simple-icons:prometheus"],
  [/grafana/, "simple-icons:grafana"],
  [/jaeger/, "simple-icons:jaeger"],
  [/opentelemetry|\botel\b|otlp/, "simple-icons:opentelemetry"],
  [/\bvault\b/, "simple-icons:vault"],
  [/consul/, "simple-icons:consul"],
  [/traefik/, "simple-icons:traefikproxy"],
  [/istio/, "simple-icons:istio"],
  [/envoy/, "simple-icons:envoyproxy"],
  [/\bhelm\b/, "simple-icons:helm"],
  [/minio/, "simple-icons:minio"],
  [/\betcd\b/, "simple-icons:etcd"],
  [/docker|moby/, "simple-icons:docker"],
  [/nginx/, "simple-icons:nginx"],
  [/\bapache\b|httpd/, "simple-icons:apache"],
  // cloud
  [/\bgcp\b|google.?cloud/, "simple-icons:googlecloud"],
  [/azure/, "simple-icons:microsoftazure"],
  // kubernetes / infra
  [/\bpod\b|container/, "carbon:container-software"],
  [/deployment|replicaset|statefulset|daemonset/, "carbon:deployment-unit-technical-execution"],
  [/namespace/, "carbon:namespace"],
  [/\bnode\b|worker|kubelet/, "carbon:bare-metal-server"],
  [/ingress|gateway|httproute/, "carbon:gateway"],
  [/load.?balanc|\blb\b/, "carbon:load-balancer-vpc"],
  [/\bk8s|kube|cluster/, "simple-icons:kubernetes"],
  // network
  [/firewall/, "carbon:firewall"],
  [/router/, "carbon:router"],
  [/switch/, "carbon:network-3"],
  [/\bvpn\b|tunnel/, "carbon:vpn"],
  [/\bdns\b/, "carbon:ibm-cloud-internet-services"],
  [/\bcdn\b|edge/, "carbon:content-delivery-network"],
  // platform entities
  [/\bcache\b/, "carbon:data-base"],
  [/\bapi\b|endpoint|rest|grpc|graphql/, "carbon:api"],
  [/gateway|proxy/, "carbon:gateway"],
  [/user|account|member|person/, "carbon:user"],
  [/org|tenant|company/, "carbon:enterprise"],
  [/workspace|project/, "carbon:workspace"],
  [/region|zone|datacenter|\bdc\b/, "carbon:location"],
  [/external|internet|third.?party|public/, "carbon:cloud"],
  [/\bweb\b|website|http/, "carbon:application-web"],
  [/worker|job|cron|batch/, "carbon:batch-job"],
  [/service|microservice|\bsvc\b|app|application/, "carbon:application"],
];

const FALLBACK_ICON = "carbon:application";

export function resolveNodeIcon(node: Pick<NodeGraphNode, "kind" | "label">): string {
  const hay = `${node.kind ?? ""} ${node.label ?? ""}`.toLowerCase();
  for (const [re, icon] of ICON_RULES) if (re.test(hay)) return icon;
  return FALLBACK_ICON;
}

// ── async rasterised-image cache ─────────────────────────────────────────────
const imgCache = new Map<string, HTMLImageElement>(); // name → ready <img>
const inflight = new Set<string>();
const failed = new Set<string>();
const listeners = new Set<() => void>();

/** Subscribe to "an icon finished loading" so a static graph can repaint. */
export function onNodeIconLoaded(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}
function notify() {
  for (const cb of listeners) {
    try {
      cb();
    } catch {
      /* ignore */
    }
  }
}

function prefixOf(name: string): string {
  const m = name.match(/^([a-z0-9-]+):/);
  return m ? m[1] : "carbon";
}

function svgFor(name: string): string | null {
  // Curated LOCAL brand set (simple-icons monochrome) — synchronous + offline,
  // tinted uniformly. No lazy collection chunk needed.
  const local = localNodeIconSvg(name, ICON_TINT);
  if (local) return local;
  // Bundled custom carbon set (currentColor outline) — tint for contrast.
  if (hasBundledIcon(name)) {
    return getIconSvg(name).replace(/currentColor/g, ICON_TINT);
  }
  const data = getIcon(name);
  if (!data) return null;
  const { body, width, height, left, top } = data;
  const vb = `${left ?? 0} ${top ?? 0} ${width ?? 24} ${height ?? 24}`;
  // logos carry their own fills; carbon/simple-icons use currentColor → tint.
  const tinted = prefixOf(name) === "logos" ? body : body.replace(/currentColor/g, ICON_TINT);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}">${tinted}</svg>`;
}

function toDataUrl(svg: string): string {
  // Unicode-safe base64.
  return "data:image/svg+xml;base64," + btoa(unescape(encodeURIComponent(svg)));
}

function startLoad(name: string): void {
  if (inflight.has(name) || failed.has(name)) return;
  inflight.add(name);
  const build = () => {
    const svg = svgFor(name);
    if (!svg) {
      inflight.delete(name);
      failed.add(name);
      return;
    }
    const img = new Image();
    img.onload = () => {
      imgCache.set(name, img);
      inflight.delete(name);
      notify();
    };
    img.onerror = () => {
      inflight.delete(name);
      failed.add(name);
    };
    img.src = toDataUrl(svg);
  };
  const prefix = prefixOf(name);
  if (prefix !== "carbon" && !hasBundledIcon(name) && !hasLocalNodeIcon(name) && !isCollectionReady(prefix)) {
    // Lazy collection (logos/simple-icons/…): register it first, then build.
    ensureIconCollection(prefix)
      .then(build)
      .catch(() => {
        inflight.delete(name);
        failed.add(name);
      });
  } else {
    build();
  }
}

/**
 * Return a ready <img> for the icon, or null while it loads (load is kicked off
 * on the first miss; subscribers are notified when it's ready).
 */
export function getNodeIconImage(name: string): HTMLImageElement | null {
  const ready = imgCache.get(name);
  if (ready) return ready;
  startLoad(name);
  return null;
}

/** Eagerly warm the cache for a set of nodes (optional; draw also lazy-loads). */
export function preloadNodeIcons(nodes: Array<Pick<NodeGraphNode, "kind" | "label">>): void {
  for (const n of nodes) startLoad(resolveNodeIcon(n));
}
