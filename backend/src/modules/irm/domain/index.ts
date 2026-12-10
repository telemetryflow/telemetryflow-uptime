// IRM domain barrel. Re-exports the IRM-owned RCA/Postmortem/Incident domain
// symbols, plus the alerting AlertInstance contracts the RCA/Postmortem services
// consume (irm → alerting is a one-way dependency).
export * from "./aggregates/Incident";
export * from "./aggregates/RcaAnalysis";
export * from "./aggregates/Postmortem";
export * from "./repositories/IIncidentRepository";
export * from "./repositories/IRcaAnalysisRepository";
export * from "./repositories/IPostmortemRepository";

// Alerting-owned contracts consumed by the moved RCA/Postmortem services.
export {
  ALERT_INSTANCE_REPOSITORY,
  type IAlertInstanceRepository,
} from "@/modules/alerting/domain/repositories/IAlertInstanceRepository";
export { AlertInstance } from "@/modules/alerting/domain/aggregates/AlertInstance";
