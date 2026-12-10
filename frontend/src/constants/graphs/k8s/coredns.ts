import type { GraphDefinition } from "../types";

export const K8S_COREDNS_GRAPHS: GraphDefinition[] = [
  {
    "graphId": "K8S10151",
    "module": "K8S",
    "title": "CoreDNS CPU Usage",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "",
    "description": "CoreDNS CPU Usage",
    "dataSource": "cpuUsage",
    "defaultQueries": [
      {
        "dialect": "tfql",
        "expression": "k8s.coredns.cpu_usage{resource_type='coredns'}",
        "legendFormat": "total"
      }
    ],
    "view": "monitoring/kubernetes/coredns-components/ResourcesSection.vue",
    "position": "coredns-cpu",
    "toggleable": true
  },
  {
    "graphId": "K8S10152",
    "module": "K8S",
    "title": "CoreDNS Memory Usage",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "",
    "description": "CoreDNS Memory Usage",
    "dataSource": "memoryUsage",
    "defaultQueries": [
      {
        "dialect": "tfql",
        "expression": "k8s.coredns.memory_usage{resource_type='coredns'}",
        "legendFormat": "total"
      }
    ],
    "view": "monitoring/kubernetes/coredns-components/ResourcesSection.vue",
    "position": "coredns-mem",
    "toggleable": true
  },
  {
    "graphId": "K8S10153",
    "module": "K8S",
    "title": "DNS Requests / sec",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "req/s",
    "description": "DNS Requests / sec",
    "dataSource": "requestsPerSec",
    "defaultQueries": [
      {
        "dialect": "tfql",
        "expression": "k8s.coredns.requests_per_sec{resource_type='coredns'}",
        "legendFormat": "total"
      }
    ],
    "view": "monitoring/kubernetes/coredns-components/RequestsSection.vue",
    "position": "coredns-req",
    "toggleable": true
  },
  {
    "graphId": "K8S10154",
    "module": "K8S",
    "title": "DNS Responses by rcode",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "",
    "description": "DNS Responses by rcode",
    "dataSource": "responsesByRcode",
    "defaultQueries": [
      {
        "dialect": "tfql",
        "expression": "k8s.coredns.requests_by_rcode{resource_type='coredns'} by (rcode)",
        "legendFormat": "{{rcode}}",
        "seriesKey": "rcode"
      }
    ],
    "view": "monitoring/kubernetes/coredns-components/RequestsSection.vue",
    "position": "coredns-resp-rcode",
    "toggleable": true
  },
  {
    "graphId": "K8S10155",
    "module": "K8S",
    "title": "Upstream Requests / sec",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "req/s",
    "description": "Upstream Requests / sec",
    "dataSource": "upstreamRequests",
    "defaultQueries": [
      {
        "dialect": "tfql",
        "expression": "k8s.coredns.upstream_requests_per_sec{resource_type='coredns'}",
        "legendFormat": "total"
      }
    ],
    "view": "monitoring/kubernetes/coredns-components/RequestsSection.vue",
    "position": "coredns-upstream",
    "toggleable": true
  },
  {
    "graphId": "K8S10156",
    "module": "K8S",
    "title": "DNS Cache Hit Rate",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "%",
    "description": "DNS Cache Hit Rate",
    "dataSource": "cacheHitsMisses",
    "defaultQueries": [
      {
        "dialect": "tfql",
        "expression": "k8s.coredns.cache_hit_rate{resource_type='coredns'}",
        "legendFormat": "total"
      }
    ],
    "view": "monitoring/kubernetes/coredns-components/CacheSection.vue",
    "position": "coredns-cache",
    "toggleable": true
  },
  {
    "graphId": "K8S10157",
    "module": "K8S",
    "title": "DNS Request Duration (p99)",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "ms",
    "description": "DNS Request Duration (p99)",
    "dataSource": "durationP99",
    "defaultQueries": [
      {
        "dialect": "tfql",
        "expression": "k8s.coredns.duration_ms{resource_type='coredns'}",
        "legendFormat": "total"
      }
    ],
    "view": "monitoring/kubernetes/coredns-components/CacheSection.vue",
    "position": "coredns-duration",
    "toggleable": true
  },
  {
    "graphId": "K8S10158",
    "module": "K8S",
    "title": "DNS Error Rate",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "%",
    "description": "DNS Error Rate",
    "dataSource": "errorRate",
    "defaultQueries": [
      {
        "dialect": "tfql",
        "expression": "k8s.coredns.error_rate{resource_type='coredns'}",
        "legendFormat": "total"
      }
    ],
    "view": "monitoring/kubernetes/coredns-components/CacheSection.vue",
    "position": "coredns-errors",
    "toggleable": true
  },
  {
    graphId: "K8S10151",
    module: "K8S",
    title: "CoreDNS Cpu Usage",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "mC",
    description: "CoreDNS — cpu usage over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(k8s.coredns.cpu.usage{}) by (instance)",
        legendFormat: "{{instance}}",
        seriesKey: "instance",
      },
    ],
    view: "monitoring/kubernetes/coredns-components/ResourcesSection.vue",
    position: "coredns-cpuUsage",
    toggleable: true,
  },
  {
    graphId: "K8S10152",
    module: "K8S",
    title: "CoreDNS Mem Usage",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "MiB",
    description: "CoreDNS — mem usage over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(k8s.coredns.memory.usage{}) by (instance)",
        legendFormat: "{{instance}}",
        seriesKey: "instance",
      },
    ],
    view: "monitoring/kubernetes/coredns-components/ResourcesSection.vue",
    position: "coredns-memUsage",
    toggleable: true,
  },
  {
    graphId: "K8S10153",
    module: "K8S",
    title: "CoreDNS Req Per Sec",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "req/s",
    description: "CoreDNS — req per sec over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(rate(coredns_dns_requests_total[5m]){}) by (instance)",
        legendFormat: "{{instance}}",
        seriesKey: "instance",
      },
    ],
    view: "monitoring/kubernetes/coredns-components/RequestsSection.vue",
    position: "coredns-reqPerSec",
    toggleable: true,
  },
  {
    graphId: "K8S10154",
    module: "K8S",
    title: "CoreDNS Resp By Rcode",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "count",
    description: "CoreDNS — resp by rcode over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(rate(coredns_dns_responses_total[5m]){}) by (rcode)",
        legendFormat: "{{rcode}}",
        seriesKey: "rcode",
      },
    ],
    view: "monitoring/kubernetes/coredns-components/RequestsSection.vue",
    position: "coredns-respByRcode",
    toggleable: true,
  },
  {
    graphId: "K8S10155",
    module: "K8S",
    title: "CoreDNS Upstream Req",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "req/s",
    description: "CoreDNS — upstream req over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(rate(coredns_forward_requests_total[5m]){}) by (instance)",
        legendFormat: "{{instance}}",
        seriesKey: "instance",
      },
    ],
    view: "monitoring/kubernetes/coredns-components/RequestsSection.vue",
    position: "coredns-upstreamReq",
    toggleable: true,
  },
  {
    graphId: "K8S10156",
    module: "K8S",
    title: "CoreDNS Cache Hits Misses",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "%",
    description: "CoreDNS — cache hits misses over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(rate(coredns_cache_hits_total[5m]) / (rate(coredns_cache_hits_total[5m]) + rate(coredns_cache_misses_total[5m])) * 100{}) by (instance)",
        legendFormat: "{{instance}}",
        seriesKey: "instance",
      },
    ],
    view: "monitoring/kubernetes/coredns-components/CacheSection.vue",
    position: "coredns-cacheHitsMisses",
    toggleable: true,
  },
  {
    graphId: "K8S10157",
    module: "K8S",
    title: "CoreDNS Duration P99",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "ms",
    description: "CoreDNS — duration p99 over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "histogram_quantile(0.99, sum(rate(coredns_dns_request_duration_seconds_bucket[5m])) by (le))",
        legendFormat: "{{instance}}",
        seriesKey: "instance",
      },
    ],
    view: "monitoring/kubernetes/coredns-components/CacheSection.vue",
    position: "coredns-durationP99",
    toggleable: true,
  },
  {
    graphId: "K8S10158",
    module: "K8S",
    title: "CoreDNS Error Rate",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "%",
    description: "CoreDNS — error rate over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(rate(coredns_dns_responses_total{rcode='SERVFAIL'}[5m])) by (instance)",
        legendFormat: "{{instance}}",
        seriesKey: "instance",
      },
    ],
    view: "monitoring/kubernetes/coredns-components/CacheSection.vue",
    position: "coredns-errorRate",
    toggleable: true,
  },

];
