// Command Handlers
export * from "./CreateReportDefinition.handler";
export * from "./UpdateReportDefinition.handler";
export * from "./DeleteReportDefinition.handler";
export * from "./DeleteReportExecution.handler";
export * from "./GenerateReport.handler";

// Query Handlers
export * from "./GetReportDefinition.handler";
export * from "./ListReportDefinitions.handler";
export * from "./GetReportExecution.handler";
export * from "./ListReportExecutions.handler";
export * from "./GetReportStats.handler";

// Event Handlers
export * from "./ReportGenerated.handler";

import { CreateReportDefinitionHandler } from "./CreateReportDefinition.handler";
import { UpdateReportDefinitionHandler } from "./UpdateReportDefinition.handler";
import { DeleteReportDefinitionHandler } from "./DeleteReportDefinition.handler";
import { DeleteReportExecutionHandler } from "./DeleteReportExecution.handler";
import { GenerateReportHandler } from "./GenerateReport.handler";
import { GetReportDefinitionHandler } from "./GetReportDefinition.handler";
import { ListReportDefinitionsHandler } from "./ListReportDefinitions.handler";
import { GetReportExecutionHandler } from "./GetReportExecution.handler";
import { ListReportExecutionsHandler } from "./ListReportExecutions.handler";
import { GetReportStatsHandler } from "./GetReportStats.handler";
import { ReportGeneratedEventHandler } from "./ReportGenerated.handler";

export const REPORTING_HANDLERS = [
  CreateReportDefinitionHandler,
  UpdateReportDefinitionHandler,
  DeleteReportDefinitionHandler,
  DeleteReportExecutionHandler,
  GenerateReportHandler,
  GetReportDefinitionHandler,
  ListReportDefinitionsHandler,
  GetReportExecutionHandler,
  ListReportExecutionsHandler,
  GetReportStatsHandler,
  ReportGeneratedEventHandler,
];
