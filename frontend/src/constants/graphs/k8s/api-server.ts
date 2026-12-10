import type { GraphDefinition } from "../types";

export const K8S_API_SERVER_GRAPHS: GraphDefinition[] = [
  {
    "graphId": "K8S10159",
    "module": "K8S",
    "title": "API Server CPU Usage",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "",
    "description": "API Server CPU Usage",
    "dataSource": "cpuUsage",
    "defaultQueries": [
      {
        "dialect": "tfql",
        "expression": "k8s.apiserver.cpu_usage{resource_type='apiserver'} by (resource_name)",
        "legendFormat": "{{resource_name}}",
        "seriesKey": "resource_name"
      }
    ],
    "view": "monitoring/kubernetes/api-server-components/ResourcesSection.vue",
    "position": "apiserver-cpu",
    "toggleable": true
  },
  {
    "graphId": "K8S10160",
    "module": "K8S",
    "title": "API Server Memory Usage",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "",
    "description": "API Server Memory Usage",
    "dataSource": "memoryUsage",
    "defaultQueries": [
      {
        "dialect": "tfql",
        "expression": "k8s.apiserver.memory_usage{resource_type='apiserver'} by (resource_name)",
        "legendFormat": "{{resource_name}}",
        "seriesKey": "resource_name"
      }
    ],
    "view": "monitoring/kubernetes/api-server-components/ResourcesSection.vue",
    "position": "apiserver-mem",
    "toggleable": true
  },
  {
    "graphId": "K8S10161",
    "module": "K8S",
    "title": "API Errors (5xx) by Instance",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "",
    "description": "API Errors (5xx) by Instance",
    "dataSource": "errorsByInstance",
    "defaultQueries": [
      {
        "dialect": "tfql",
        "expression": "k8s.apiserver.error_rate{resource_type='apiserver'} by (resource_name)",
        "legendFormat": "{{resource_name}}",
        "seriesKey": "resource_name"
      }
    ],
    "view": "monitoring/kubernetes/api-server-components/ErrorsSection.vue",
    "position": "apiserver-err-inst",
    "toggleable": true
  },
  {
    "graphId": "K8S10162",
    "module": "K8S",
    "title": "API Errors (5xx) by Instance",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "",
    "description": "API Errors (5xx) by Instance",
    "dataSource": "errorsByVerb",
    "defaultQueries": [
      {
        "dialect": "tfql",
        "expression": "k8s.apiserver.error_rate{resource_type='apiserver'} by (resource_name)",
        "legendFormat": "{{resource_name}}",
        "seriesKey": "resource_name"
      }
    ],
    "view": "monitoring/kubernetes/api-server-components/ErrorsSection.vue",
    "position": "apiserver-err-verb",
    "toggleable": true
  },
  {
    "graphId": "K8S10163",
    "module": "K8S",
    "title": "API Requests / sec (by HTTP code)",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "req/s",
    "description": "API Requests / sec (by HTTP code)",
    "dataSource": "requestsByCode",
    "defaultQueries": [
      {
        "dialect": "tfql",
        "expression": "k8s.apiserver.requests_by_code{resource_type='apiserver'} by (code)",
        "legendFormat": "{{code}}",
        "seriesKey": "code"
      }
    ],
    "view": "monitoring/kubernetes/api-server-components/RequestsSection.vue",
    "position": "apiserver-req-code",
    "toggleable": true
  },
  {
    "graphId": "K8S10164",
    "module": "K8S",
    "title": "API Requests / sec (by verb)",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "req/s",
    "description": "API Requests / sec (by verb)",
    "dataSource": "requestsByVerb",
    "defaultQueries": [
      {
        "dialect": "tfql",
        "expression": "k8s.apiserver.requests_by_verb{resource_type='apiserver'} by (verb)",
        "legendFormat": "{{verb}}",
        "seriesKey": "verb"
      }
    ],
    "view": "monitoring/kubernetes/api-server-components/RequestsSection.vue",
    "position": "apiserver-req-verb",
    "toggleable": true
  },
  {
    "graphId": "K8S10165",
    "module": "K8S",
    "title": "API Requests Stacked (by instance)",
    "component": "AreaChart",
    "chartType": "stacked-area",
    "signalType": "kubernetes",
    "unit": "req/s",
    "description": "API Requests Stacked (by instance)",
    "dataSource": "requestsStacked",
    "defaultQueries": [
      {
        "dialect": "tfql",
        "expression": "k8s.apiserver.requests_per_sec{resource_type='apiserver'} by (resource_name)",
        "legendFormat": "{{resource_name}}",
        "seriesKey": "resource_name"
      }
    ],
    "view": "monitoring/kubernetes/api-server-components/RequestsSection.vue",
    "position": "apiserver-req-stacked",
    "toggleable": true
  },
  {
    "graphId": "K8S10166",
    "module": "K8S",
    "title": "API Request Latency (by instance)",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "ms",
    "description": "API Request Latency (by instance)",
    "dataSource": "latencyByVerb",
    "defaultQueries": [
      {
        "dialect": "tfql",
        "expression": "k8s.apiserver.latency_ms{resource_type='apiserver'} by (resource_name)",
        "legendFormat": "{{resource_name}}",
        "seriesKey": "resource_name"
      }
    ],
    "view": "monitoring/kubernetes/api-server-components/LatencySection.vue",
    "position": "apiserver-lat-verb",
    "toggleable": true
  },
  {
    "graphId": "K8S10167",
    "module": "K8S",
    "title": "API Request Latency (by instance)",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "ms",
    "description": "API Request Latency (by instance)",
    "dataSource": "latencyByInstance",
    "defaultQueries": [
      {
        "dialect": "tfql",
        "expression": "k8s.apiserver.latency_ms{resource_type='apiserver'} by (resource_name)",
        "legendFormat": "{{resource_name}}",
        "seriesKey": "resource_name"
      }
    ],
    "view": "monitoring/kubernetes/api-server-components/LatencySection.vue",
    "position": "apiserver-lat-inst",
    "toggleable": true
  },
  {
    "graphId": "K8S10168",
    "module": "K8S",
    "title": "Work Queue Depth (by instance)",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "kubernetes",
    "unit": "",
    "description": "Work Queue Depth (by instance)",
    "dataSource": "workQueue",
    "defaultQueries": [
      {
        "dialect": "tfql",
        "expression": "k8s.apiserver.work_queue_depth{resource_type='apiserver'} by (resource_name)",
        "legendFormat": "{{resource_name}}",
        "seriesKey": "resource_name"
      }
    ],
    "view": "monitoring/kubernetes/api-server-components/LatencySection.vue",
    "position": "apiserver-workqueue",
    "toggleable": true
  },
  {
    graphId: "K8S10159",
    module: "K8S",
    title: "API Server Cpu Usage",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "mC",
    description: "API Server — cpu usage over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(k8s.apiserver.cpu.usage{}) by (instance)",
        legendFormat: "{{instance}}",
        seriesKey: "instance",
      },
    ],
    view: "monitoring/kubernetes/api-server-components/ResourcesSection.vue",
    position: "apiserver-cpuUsage",
    toggleable: true,
  },
  {
    graphId: "K8S10160",
    module: "K8S",
    title: "API Server Mem Usage",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "MiB",
    description: "API Server — mem usage over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(k8s.apiserver.memory.usage{}) by (instance)",
        legendFormat: "{{instance}}",
        seriesKey: "instance",
      },
    ],
    view: "monitoring/kubernetes/api-server-components/ResourcesSection.vue",
    position: "apiserver-memUsage",
    toggleable: true,
  },
  {
    graphId: "K8S10161",
    module: "K8S",
    title: "API Server Err By Instance",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "count",
    description: "API Server — err by instance over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(rate(apiserver_request_total{code=~'5..'}[5m])) by (instance)",
        legendFormat: "{{instance}}",
        seriesKey: "instance",
      },
    ],
    view: "monitoring/kubernetes/api-server-components/ErrorsSection.vue",
    position: "apiserver-errByInstance",
    toggleable: true,
  },
  {
    graphId: "K8S10162",
    module: "K8S",
    title: "API Server Err By Verb",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "count",
    description: "API Server — err by verb over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(rate(apiserver_request_total{code=~'5..'}[5m])) by (verb)",
        legendFormat: "{{verb}}",
        seriesKey: "verb",
      },
    ],
    view: "monitoring/kubernetes/api-server-components/ErrorsSection.vue",
    position: "apiserver-errByVerb",
    toggleable: true,
  },
  {
    graphId: "K8S10163",
    module: "K8S",
    title: "API Server Req By Code",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "req/s",
    description: "API Server — req by code over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(rate(apiserver_request_total[5m]){}) by (code)",
        legendFormat: "{{code}}",
        seriesKey: "code",
      },
    ],
    view: "monitoring/kubernetes/api-server-components/RequestsSection.vue",
    position: "apiserver-reqByCode",
    toggleable: true,
  },
  {
    graphId: "K8S10164",
    module: "K8S",
    title: "API Server Req By Verb",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "req/s",
    description: "API Server — req by verb over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(rate(apiserver_request_total[5m]){}) by (verb)",
        legendFormat: "{{verb}}",
        seriesKey: "verb",
      },
    ],
    view: "monitoring/kubernetes/api-server-components/RequestsSection.vue",
    position: "apiserver-reqByVerb",
    toggleable: true,
  },
  {
    graphId: "K8S10165",
    module: "K8S",
    title: "API Server Req Stacked",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "req/s",
    description: "API Server — req stacked over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(rate(apiserver_request_total[5m]){}) by (instance)",
        legendFormat: "{{instance}}",
        seriesKey: "instance",
      },
    ],
    view: "monitoring/kubernetes/api-server-components/RequestsSection.vue",
    position: "apiserver-reqStacked",
    toggleable: true,
  },
  {
    graphId: "K8S10166",
    module: "K8S",
    title: "API Server Lat By Verb",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "ms",
    description: "API Server — lat by verb over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "histogram_quantile(0.99, sum(rate(apiserver_request_duration_seconds_bucket[5m])) by (le, verb))",
        legendFormat: "{{verb}}",
        seriesKey: "verb",
      },
    ],
    view: "monitoring/kubernetes/api-server-components/LatencySection.vue",
    position: "apiserver-latByVerb",
    toggleable: true,
  },
  {
    graphId: "K8S10167",
    module: "K8S",
    title: "API Server Lat By Instance",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "ms",
    description: "API Server — lat by instance over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "histogram_quantile(0.99, sum(rate(apiserver_request_duration_seconds_bucket[5m])) by (le, instance))",
        legendFormat: "{{instance}}",
        seriesKey: "instance",
      },
    ],
    view: "monitoring/kubernetes/api-server-components/LatencySection.vue",
    position: "apiserver-latByInstance",
    toggleable: true,
  },
  {
    graphId: "K8S10168",
    module: "K8S",
    title: "API Server Work Queue",
    component: "TimeSeriesChart",
    chartType: "timeseries",
    signalType: "kubernetes",
    unit: "count",
    description: "API Server — work queue over time.",
    dataSource: "kubernetes_metrics",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "sum(rate(workqueue_adds_total[5m]){}) by (instance)",
        legendFormat: "{{instance}}",
        seriesKey: "instance",
      },
    ],
    view: "monitoring/kubernetes/api-server-components/LatencySection.vue",
    position: "apiserver-workQueue",
    toggleable: true,
  },

];
