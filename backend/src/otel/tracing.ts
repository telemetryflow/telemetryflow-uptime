import { config } from "dotenv";
import { NodeSDK } from "@opentelemetry/sdk-node";

// Load .env file before anything else
config();

const MODULE_NAME = "OTELTracing";

import { getNodeAutoInstrumentations } from "@opentelemetry/auto-instrumentations-node";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http";
import { OTLPMetricExporter } from "@opentelemetry/exporter-metrics-otlp-http";
import { OTLPLogExporter } from "@opentelemetry/exporter-logs-otlp-http";
import { ConsoleSpanExporter } from "@opentelemetry/sdk-trace-node";
import {
  ConsoleMetricExporter,
  PeriodicExportingMetricReader,
} from "@opentelemetry/sdk-metrics";
import {
  BatchLogRecordProcessor,
  ConsoleLogRecordExporter,
} from "@opentelemetry/sdk-logs";
import { resourceFromAttributes } from "@opentelemetry/resources";
import {
  ATTR_SERVICE_NAME,
  ATTR_SERVICE_VERSION,
} from "@opentelemetry/semantic-conventions";
import { SpanStatusCode } from "@opentelemetry/api";
import { Logger } from "@nestjs/common";
import type { IncomingMessage, ServerResponse } from "http";

// Bootstrap logger: startTracing() runs before the Nest app / winston logger
// exists, so use the standalone NestJS Logger (satisfies the no-console
// pre-commit gate for production code).
const logger = new Logger(MODULE_NAME);

const resource = resourceFromAttributes({
  [ATTR_SERVICE_NAME]:
    process.env.OTEL_SERVICE_NAME || "telemetryflow-platform",
  [ATTR_SERVICE_VERSION]: process.env.npm_package_version || "1.3.0",
});

const endpoint = process.env.OTEL_EXPORTER_OTLP_ENDPOINT;

const traceExporter = endpoint
  ? new OTLPTraceExporter({ url: `${endpoint}/v1/traces` })
  : new ConsoleSpanExporter();

const metricReader = new PeriodicExportingMetricReader({
  exporter: endpoint
    ? new OTLPMetricExporter({ url: `${endpoint}/v1/metrics` })
    : new ConsoleMetricExporter(),
  exportIntervalMillis: 60000,
});

const logProcessor = new BatchLogRecordProcessor(
  endpoint
    ? new OTLPLogExporter({ url: `${endpoint}/v1/logs` })
    : new ConsoleLogRecordExporter(),
);

export const otelSDK = new NodeSDK({
  resource,
  traceExporter,
  // @opentelemetry/sdk-node >=0.30x renamed the single `metricReader` and
  // `logRecordProcessor` options to the array forms `metricReaders` /
  // `logRecordProcessors`. Keep the single reader/processor wrapped.
  metricReaders: [metricReader],
  logRecordProcessors: [logProcessor],
  instrumentations: [
    getNodeAutoInstrumentations({
      "@opentelemetry/instrumentation-fs": { enabled: false },
      "@opentelemetry/instrumentation-http": {
        // Exclude OTLP ingestion routes to prevent feedback loop:
        // Backend traces → Collector → POST /v2/traces → Backend traces → ...
        ignoreIncomingRequestHook: (req: IncomingMessage) => {
          const url = req.url || "";
          return (
            url.startsWith("/v1/traces") ||
            url.startsWith("/v1/metrics") ||
            url.startsWith("/v1/logs") ||
            url.startsWith("/v2/traces") ||
            url.startsWith("/v2/metrics") ||
            url.startsWith("/v2/logs") ||
            url.startsWith("/health")
          );
        },
        requestHook: (span, request) => {
          // Add route to span name
          const req = request as any;
          const route = req.route?.path || req.url || "";
          if (route && req.method) {
            span.updateName(`${req.method} ${route}`);
          }
        },
        responseHook: (span, response) => {
          // Set explicit OK status for successful HTTP responses (2xx/3xx)
          // By default OTEL only sets ERROR for 5xx, leaving everything as UNSET
          const res = response as ServerResponse;
          const statusCode = res.statusCode;
          if (statusCode && statusCode >= 200 && statusCode < 400) {
            span.setStatus({ code: SpanStatusCode.OK });
          }
        },
      },
    }),
  ],
});

export function startTracing() {
  const otelEnabled = process.env.OTEL_ENABLED !== "false";

  if (otelEnabled) {
    otelSDK.start();
    logger.log("✓ OpenTelemetry SDK started");
    logger.log(
      `✓ Service: ${process.env.OTEL_SERVICE_NAME || "telemetryflow-platform"}`,
    );
    logger.log(`✓ Endpoint: ${endpoint || "console"}`);
    logger.log("✓ Exporting: traces, metrics, logs");
  } else {
    logger.log("✗ OpenTelemetry disabled (OTEL_ENABLED=false)");
  }
}

export function stopTracing() {
  const otelEnabled = process.env.OTEL_ENABLED !== "false";

  if (otelEnabled) {
    return otelSDK.shutdown();
  }
}
