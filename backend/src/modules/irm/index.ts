export { IrmModule } from "./irm.module";
export { IncidentResponseService } from "./application/services/IncidentResponse.service";
export type {
  IncidentSummary,
  IncidentDto,
} from "./application/services/IncidentResponse.service";
export { IncidentCorrelationService } from "./application/services/IncidentCorrelation.service";
export { Incident, IncidentSeverity, IncidentStatus } from "./domain/aggregates/Incident";
export {
  INCIDENT_REPOSITORY,
  type IIncidentRepository,
} from "./domain/repositories/IIncidentRepository";
