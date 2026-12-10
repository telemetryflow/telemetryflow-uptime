/**
 * TFQL (TelemetryFlow Query Language) utilities
 * Helpers for building and parsing TFQL queries
 */

import type { LocationQuery } from "vue-router";

/**
 * Field mapping from URL parameter names to TFQL field paths
 */
export const URL_PARAM_TO_TFQL_FIELD: Record<string, string> = {
  // Per-module URL-param → TFQL-field map. The canonical param for each field is
  // listed FIRST so the reverse lookup (`getTfqlFieldUrlParam`) stays stable.
  // Resolution of the resulting TFQL field happens in three tiers:
  //   1. special top-level fields (serviceName, severityText, traceId, spanId,
  //      body) — resolved by the backend TFQL parser;
  //   2. resource.* paths that `TFQL_RESOURCE_TO_LOGQUERY_FIELD` converts to
  //      structured LogQuery filters (k8s / host / service);
  //   3. everything else (db.*, http.*, network.*, messaging.*, cloud.*,
  //      container.*) — applied as a log-ATTRIBUTE filter, so it narrows results
  //      only when the ingested logs actually carry that attribute key.
  // Every field path below is grounded in a key the field-extractor / log+trace
  // types already surface; none are invented.

  // ── Service ──
  service: "serviceName",
  serviceName: "serviceName",
  svc: "serviceName",
  serviceNamespace: "resource.service.namespace",
  serviceVersion: "resource.service.version",
  // ── Severity / level ──
  level: "severityText",
  severity: "severityText",
  severityText: "severityText",
  // ── Trace correlation ──
  traceId: "traceId",
  traceID: "traceId",
  trace: "traceId",
  spanId: "spanId",
  spanID: "spanId",
  span: "spanId",
  // ── Full-text (log body / message) ──
  body: "body",
  message: "body",
  // ── Host / VM / agent / bare-metal (all collapse to resource.host.name) ──
  host: "resource.host.name",
  hostName: "resource.host.name",
  hostname: "resource.host.name",
  vm: "resource.host.name",
  agent: "resource.host.name",
  instance: "resource.host.name",
  hostId: "resource.host.id",
  // ── Kubernetes ──
  pod: "resource.k8s.pod.name",
  podName: "resource.k8s.pod.name",
  namespace: "resource.k8s.namespace.name",
  namespaceName: "resource.k8s.namespace.name",
  ns: "resource.k8s.namespace.name",
  node: "resource.k8s.node.name",
  nodeName: "resource.k8s.node.name",
  container: "resource.k8s.container.name",
  containerName: "resource.k8s.container.name",
  deployment: "resource.k8s.deployment.name",
  deploymentName: "resource.k8s.deployment.name",
  workload: "resource.k8s.deployment.name",
  cluster: "resource.k8s.cluster.id",
  clusterId: "resource.k8s.cluster.id",
  // ── Cloud ──
  cloud: "cloud.provider",
  cloudProvider: "cloud.provider",
  region: "cloud.region",
  cloudRegion: "cloud.region",
  // ── Container runtime ──
  containerRuntime: "container.runtime",
  // ── Kubernetes cluster name (distinct from cluster.id; attribute filter) ──
  clusterName: "k8s.cluster.name",
  // ── Database (DB monitoring) ──
  db: "db.system",
  dbSystem: "db.system",
  dbName: "db.name",
  dbOperation: "db.operation",
  dbStatement: "db.statement",
  // ── HTTP ──
  method: "http.request.method",
  httpMethod: "http.request.method",
  route: "http.route",
  httpRoute: "http.route",
  statusCode: "http.response.status_code",
  httpStatus: "http.response.status_code",
  url: "http.url",
  httpUrl: "http.url",
  urlPath: "url.path",
  // ── Network / transport ──
  peer: "network.peer.address",
  peerAddress: "network.peer.address",
  server: "server.address",
  // ── RPC / gRPC ──
  rpc: "rpc.system",
  rpcSystem: "rpc.system",
  rpcService: "rpc.service",
  rpcMethod: "rpc.method",
  // ── Messaging / Queue ──
  messagingSystem: "messaging.system",
  messagingOperation: "messaging.operation",
  // ── Uptime / synthetic monitor (routes to a structured LogQuery field) ──
  monitor: "resource.uptime.monitor_name",
  monitorName: "resource.uptime.monitor_name",
  monitorId: "resource.uptime.monitor_id",
  // ── Error / exception ──
  error: "exception.type",
  exceptionType: "exception.type",
  exceptionMessage: "exception.message",
  // ── Code location ──
  codeFunction: "code.function",
  codeFile: "code.filepath",
};

/**
 * Format a filter value for TFQL query.
 *
 * Wraps the value in double quotes unless it is a "bare-safe" token — one made
 * up only of letters, digits, `_`, `.` and the `*` wildcard. Anything else
 * (hyphens, slashes, colons, spaces, parens, commas, `@`, …) MUST be quoted,
 * because the TFQL lexer only scans `[A-Za-z0-9_]` runs as identifiers and has
 * no operator for a bare `-`: an unquoted `host-01` tokenizes as `host` then
 * throws `Unexpected character: -`, so the whole query fails and returns no
 * data. Quoting turns the value into a single STRING literal that matches.
 * `*` is kept bare so wildcard terms (`web*`) still work.
 */
export function formatTfqlValue(value: string): string {
  if (/^[A-Za-z0-9_.*]+$/.test(value)) {
    return value;
  }
  // Escape embedded backslashes and quotes so the lexer's string scanner reads
  // the value back intact (it supports \\ and \" escapes).
  const escaped = value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  return `"${escaped}"`;
}

/**
 * Build a TFQL query term from field and value
 */
export function buildTfqlTerm(
  field: string,
  value: string,
  operator: string = ":",
): string {
  return `${field}${operator}${formatTfqlValue(value)}`;
}

/**
 * Build a TFQL query string from Vue Router query params
 * Converts URL params like ?pod=xxx&namespace=yyy to TFQL format
 */
export function buildTfqlFromUrlParams(query: LocationQuery): string {
  // Raw TFQL passthrough: a `q` param carries a full query verbatim (e.g. the
  // agent → logs jump uses an OR filter across host + service). It wins over the
  // mapped params so callers can express operators the map can't (OR, grouping).
  if (typeof query.q === "string" && query.q.trim()) {
    return query.q.trim();
  }

  const searchTerms: string[] = [];

  for (const [param, tfqlField] of Object.entries(URL_PARAM_TO_TFQL_FIELD)) {
    const value = query[param];
    if (value && typeof value === "string") {
      searchTerms.push(buildTfqlTerm(tfqlField, value));
    }
  }

  return searchTerms.join(" AND ");
}

/**
 * Parse a simple TFQL term into field, operator, and value
 * Example: "field:value" -> { field: "field", operator: ":", value: "value" }
 */
export function parseTfqlTerm(
  term: string,
): { field: string; operator: string; value: string } | null {
  // Match patterns like: field:value, field:*value*, field:>100, field:"quoted value"
  const match = term.match(/^([a-zA-Z0-9_.]+)(:|:\*|>|<|>=|<=)(.+)$/);
  if (!match) return null;

  let value = match[3];
  // Remove surrounding quotes if present
  if (value.startsWith('"') && value.endsWith('"')) {
    value = value.slice(1, -1);
  }

  return {
    field: match[1],
    operator: match[2],
    value,
  };
}

/**
 * Get the URL parameter name for a TFQL field path
 */
export function getTfqlFieldUrlParam(tfqlField: string): string | undefined {
  for (const [param, field] of Object.entries(URL_PARAM_TO_TFQL_FIELD)) {
    if (field === tfqlField) {
      return param;
    }
  }
  return undefined;
}

/**
 * Convert a TFQL query to URL query params
 * Inverse of buildTfqlFromUrlParams
 */
export function tfqlToUrlParams(tfqlQuery: string): Record<string, string> {
  const params: Record<string, string> = {};

  // Split by AND (case insensitive)
  const terms = tfqlQuery.split(/\s+AND\s+/i);

  for (const term of terms) {
    const parsed = parseTfqlTerm(term.trim());
    if (parsed) {
      const urlParam = getTfqlFieldUrlParam(parsed.field);
      if (urlParam) {
        params[urlParam] = parsed.value;
      }
    }
  }

  return params;
}

/**
 * Mapping from TFQL resource field paths to LogQuery STRUCTURED fields.
 *
 * Unlike `URL_PARAM_TO_TFQL_FIELD`, the right-hand side here is NOT a free TFQL
 * path — it is a concrete structured field on the `LogQuery` request body
 * (see `types/log.ts`). The backend only exposes structured log filters for
 * Kubernetes (namespace/pod/container/cluster/node/deployment), host, and
 * service, so those are the only module targets available; other modules
 * (db/http/network/messaging/cloud) have no structured LogQuery field and are
 * filtered via the free-text attribute path instead (left in the cleaned query).
 * Multiple source aliases per module route to the same structured target.
 */
const TFQL_RESOURCE_TO_LOGQUERY_FIELD: Record<string, string> = {
  // ── Kubernetes namespace ──
  "resource.k8s.namespace.name": "k8sNamespace",
  "k8s.namespace.name": "k8sNamespace",
  "k8s.namespace": "k8sNamespace",
  // ── Kubernetes pod ──
  "resource.k8s.pod.name": "k8sPodName",
  "k8s.pod.name": "k8sPodName",
  "k8s.pod": "k8sPodName",
  // ── Kubernetes container ──
  "resource.k8s.container.name": "k8sContainerName",
  "k8s.container.name": "k8sContainerName",
  "container.name": "k8sContainerName",
  // ── Kubernetes cluster ──
  "resource.k8s.cluster.id": "k8sClusterId",
  "k8s.cluster.id": "k8sClusterId",
  // ── Kubernetes node ──
  "resource.k8s.node.name": "k8sNodeName",
  "k8s.node.name": "k8sNodeName",
  // ── Kubernetes deployment / workload ──
  "resource.k8s.deployment.name": "k8sDeploymentName",
  "k8s.deployment.name": "k8sDeploymentName",
  // ── Host / VM ──
  "resource.host.name": "hostName",
  "host.name": "hostName",
  "resource.host.hostname": "hostName",
  // ── Service ──
  "resource.service.name": "serviceName",
  "service.name": "serviceName",
  // ── Uptime monitor (synthetic checks dual-written to the logs table with
  //    service_name="tfo.uptime" + resource attrs uptime.monitor_id/name) ──
  "resource.uptime.monitor_id": "uptimeMonitorId",
  "uptime.monitor_id": "uptimeMonitorId",
  "resource.uptime.monitor_name": "uptimeMonitorName",
  "uptime.monitor_name": "uptimeMonitorName",
};

/**
 * Parse TFQL query string and extract resource.* filter terms as structured LogQuery fields.
 * Returns the cleaned query (with resource.* terms removed) and the extracted structured fields.
 */
export function parseTfqlResourceFilters(tfqlQuery: string): {
  cleanedQuery: string;
  structuredFilters: Record<string, string>;
} {
  if (!tfqlQuery.trim()) return { cleanedQuery: "", structuredFilters: {} };

  const terms = tfqlQuery.split(/\s+AND\s+/i);
  const remaining: string[] = [];
  const structuredFilters: Record<string, string> = {};

  for (const term of terms) {
    const parsed = parseTfqlTerm(term.trim());
    if (parsed && TFQL_RESOURCE_TO_LOGQUERY_FIELD[parsed.field]) {
      structuredFilters[TFQL_RESOURCE_TO_LOGQUERY_FIELD[parsed.field]] = parsed.value;
    } else if (term.trim()) {
      remaining.push(term.trim());
    }
  }

  return { cleanedQuery: remaining.join(" AND "), structuredFilters };
}

/**
 * Decompose a TFQL query into structured filters for volume/patterns endpoints.
 * Extracts severityText, serviceName, body, and source terms into separate fields.
 * Remaining unrecognized terms are treated as body search text.
 */
export interface TfqlStructuredFilters {
  bodyQuery?: string;
  severity?: string[];
  serviceName?: string[];
  source?: string[];
}

const TFQL_FIELD_TO_FILTER: Record<string, keyof TfqlStructuredFilters> = {
  severityText: "severity",
  severity_text: "severity",
  level: "severity",
  serviceName: "serviceName",
  service_name: "serviceName",
  service: "serviceName",
  source: "source",
  scope_name: "source",
};

export function parseTfqlToStructuredFilters(tfqlQuery: string): TfqlStructuredFilters {
  if (!tfqlQuery.trim()) return {};

  const terms = tfqlQuery.split(/\s+AND\s+/i);
  const filters: TfqlStructuredFilters = {};
  const bodyParts: string[] = [];

  for (const term of terms) {
    const trimmed = term.trim();
    const parsed = parseTfqlTerm(trimmed);

    if (parsed) {
      const filterKey = TFQL_FIELD_TO_FILTER[parsed.field];
      if (filterKey && filterKey !== "bodyQuery") {
        // Accumulate array-type filters (severity, serviceName, source)
        const arr = (filters[filterKey] as string[] | undefined) || [];
        arr.push(parsed.value.replace(/^\*|\*$/g, ""));
        (filters as any)[filterKey] = arr;
      } else if (parsed.field === "body" || parsed.field === "message") {
        // body:*timeout* → strip wildcards for LIKE search
        bodyParts.push(parsed.value.replace(/^\*|\*$/g, ""));
      }
      // Any OTHER field:value term (resource.host.name, k8s.*, uptime.*, an
      // arbitrary attribute, …) is a STRUCTURED filter the backend already
      // applies via rawQuery. It must NOT be pushed into bodyQuery: doing so
      // turned it into a client-side free-text `body includes("host.name:...")`
      // match that wrongly emptied the table even though the server returned
      // the matching rows (histogram/stats showed the hits, the datatable went
      // blank). Dropping it here lets the backend own the match.
    } else if (trimmed) {
      // Plain text (no field: prefix) — genuine free-text body search
      bodyParts.push(trimmed);
    }
  }

  if (bodyParts.length > 0) {
    filters.bodyQuery = bodyParts.join(" ");
  }

  return filters;
}

/**
 * TFQL operators with descriptions
 */
export const TFQL_OPERATORS = [
  { label: ":", value: ":", description: "equals" },
  { label: ":*", value: ":*", description: "wildcard match" },
  { label: ">", value: ">", description: "greater than" },
  { label: "<", value: "<", description: "less than" },
  { label: ">=", value: ">=", description: "greater or equal" },
  { label: "<=", value: "<=", description: "less or equal" },
] as const;

/**
 * TFQL boolean operators
 */
export const TFQL_BOOLEAN_OPERATORS = ["AND", "OR", "NOT"] as const;

export type TfqlOperator = (typeof TFQL_OPERATORS)[number]["value"];
export type TfqlBooleanOperator = (typeof TFQL_BOOLEAN_OPERATORS)[number];
