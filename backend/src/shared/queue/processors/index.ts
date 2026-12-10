// Queue Processors Exports
export { BaseProcessor } from "./base.processor";

export {
  OtlpIngestionProcessor,
  OtlpIngestionJobType,
} from "./otlp-ingestion.processor";

export {
  DomainEventsProcessor,
  DomainEventJobType,
} from "./domain-events.processor";

export { TelemetryProcessor, TelemetryJobType } from "./telemetry.processor";

export { AlertsProcessor, AlertJobType } from "./alerts.processor";

export {
  NotificationsProcessor,
  NotificationJobType,
} from "./notifications.processor";

// Re-import for array usage (exports above are type-level re-exports)
import { OtlpIngestionProcessor as _OtlpIngestionProcessor } from "./otlp-ingestion.processor";
import { DomainEventsProcessor as _DomainEventsProcessor } from "./domain-events.processor";
import { TelemetryProcessor as _TelemetryProcessor } from "./telemetry.processor";
import { AlertsProcessor as _AlertsProcessor } from "./alerts.processor";
import { NotificationsProcessor as _NotificationsProcessor } from "./notifications.processor";

// All processors array for easy registration
export const AllProcessors = [
  _OtlpIngestionProcessor,
  _DomainEventsProcessor,
  _TelemetryProcessor,
  _AlertsProcessor,
  _NotificationsProcessor,
];
