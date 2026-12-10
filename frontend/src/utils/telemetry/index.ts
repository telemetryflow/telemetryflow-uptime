/**
 * Telemetry Helpers - Main Export
 *
 * Global helpers for fetch, generator & ingestion data supporting:
 * - Mock Data generation for development & testing
 * - OTEL Community "/v1" ingestions
 * - TFO "/v2" ingestions
 */

// ============================================
// Types
// ============================================
export type {
  // Data source
  DataSourceType,
  DataSourceConfig,
  TelemetryResponse,
  TimeRange,

  // OTEL Resource
  OTELResource,

  // OTEL v1 Protocol types
  OTELv1Metric,
  OTELv1LogRecord,
  OTELv1Span,
  OTELv1KeyValue,
  OTELv1AnyValue,

  // Kubernetes types
  K8sNode,
  K8sNodeMetrics,
  K8sPod,
  K8sPodMetrics,
  K8sContainer,
  K8sDeployment,
  K8sDeploymentMetrics,
  K8sNamespace,
  K8sNamespaceMetrics,
  K8sClusterData,
  K8sClusterMetrics,
  K8sOverview,
  K8sPersistentVolume,
  K8sClusterOverview,

  // VM types
  VMInfo,
  VMMetricsBundle,
  VMCPUMetrics,
  VMMemoryMetrics,
  VMDiskMetrics,
  VMNetworkMetrics,

  // Other types
  TimeSeriesConfig,
  TimeSeriesPoint,
  Incident,
  AlertRuleTemplate,
} from './types';

// ============================================
// Constants
// ============================================
export {
  // OTEL standards
  OTEL_SEVERITY_LEVELS,
  OTEL_SEVERITY_TEXT,
  OTEL_METRIC_TYPES,
  OTEL_SPAN_KINDS,
  OTEL_SPAN_KIND_TEXT,
  OTEL_SPAN_STATUS_CODES,
  OTEL_SPAN_STATUS_TEXT,

  // API Endpoints
  OTEL_V1_ENDPOINTS,
  TFO_V2_ENDPOINTS,

  // Metric names
  VM_METRICS,
  K8S_METRICS,
  APP_METRICS,

  // Mock data
  MOCK_SERVICES,
  MOCK_OPERATIONS,
  MOCK_NAMESPACES,
  MOCK_CLOUD_PROVIDERS,
  MOCK_CLOUD_REGIONS,
  MOCK_CLUSTERS,
  MOCK_REGIONS,

  // Thresholds
  DEFAULT_THRESHOLDS,
} from './constants';

// ============================================
// Common Utilities
// ============================================
export {
  // Fetcher
  fetchTelemetryData,
  fetchMultiple,
  fetchWithRetry,
  createFetchOptions,
  createSuccessResponse,
  createErrorResponse,
  buildUrl,
  getEndpoint,
  createMockSource,
  createOTELv1Source,
  createTFOv2Source,
  isValidSource,

  // Generator
  SeededRandom,
  setGlobalSeed,
  getGlobalRandom,
  createSeededRandom,
  generateTimeSeries,
  generatePercentageTimeSeries,
  generateCounterTimeSeries,
  generateTraceId,
  generateSpanId,
  generateMetricId,
  generateLogId,
  generateAlertId,
  generateUUID,
  generateOTELResource,
  generateVMResource,
  generateK8sResource,
  generateHostname,
  generatePodName,
  generateNodeName,
  generateTimestamp,
  generateTimestamps,
  getDefaultTimeRange,
  getRecommendedInterval,

  // Chart-friendly series generators
  generateChartSeries,
  generateChartSeriesMultiple,
  toChartSeries,
  fromChartSeries,

  // Transformer - OTEL
  otelKeyValueToRecord,
  recordToOtelKeyValue,
  extractAnyValue,
  valueToAnyValue,
  metricLabelsToRecord,
  recordToMetricLabels,
  flattenResource,
  extractServiceFromResource,
  extractNamespaceFromResource,

  // Transformer - Timestamps
  nanosToMillis,
  millisToNanos,
  isoToMillis,
  millisToIso,

  // Transformer - Severity
  severityNumberToText,
  severityTextToNumber,
  severityToLogLevel,
  logLevelToSeverity,

  // Transformer - Spans
  spanKindToString,
  stringToSpanKind,
  spanStatusCodeToString,
  stringToSpanStatusCode,
  nanosToDuration,
  durationToNanos,

  // Transformer - Byte Units (Constants)
  BINARY_UNITS,
  DECIMAL_UNITS,

  // Transformer - Binary (IEC) Byte Conversions
  bytesToKiB,
  bytesToMiB,
  bytesToGiB,
  bytesToTiB,
  kibToBytes,
  mibToBytes,
  gibToBytes,
  tibToBytes,

  // Transformer - Decimal (SI) Byte Conversions
  bytesToKB,
  bytesToMB,
  bytesToGB,
  bytesToTB,
  kbToBytes,
  mbToBytes,
  gbToBytes,
  tbToBytes,

  // Transformer - Auto-Format Byte Functions
  formatBytes,
  formatBytesBinary,
  formatBytesDecimal,
  formatBytesShort,

  // Transformer - Parse Byte Functions
  parseBytes,
  parseK8sResourceValue,
  formatK8sResourceValue,
  renderResourceValue,

  // Transformer - Bandwidth/Rate Functions
  formatBandwidth,
  formatTransferRate,
  bytesToBits,
  bitsToBytes,

  // Transformer - Percentages
  ratioToPercent,
  percentToRatio,
  calculateUtilization,

  // Transformer - Query
  transformPromQLToTFQL,
  transformTFQLToPromQL,
} from './common';
export type { FetchOptions, FormatBytesOptions, BinaryUnit, DecimalUnit, ByteUnit, ChartSeries } from './common';
