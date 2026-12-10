// Command Handlers
export * from "./CreateService.handler";
export * from "./UpdateService.handler";
export * from "./DeleteService.handler";
export * from "./CreateServiceDependency.handler";
export * from "./DeleteServiceDependency.handler";

// Query Handlers
export * from "./GetService.handler";
export * from "./ListServices.handler";
export * from "./GetServiceDependencies.handler";
export * from "./GetServiceHealth.handler";

import { CreateServiceHandler } from "./CreateService.handler";
import { UpdateServiceHandler } from "./UpdateService.handler";
import { DeleteServiceHandler } from "./DeleteService.handler";
import { CreateServiceDependencyHandler } from "./CreateServiceDependency.handler";
import { DeleteServiceDependencyHandler } from "./DeleteServiceDependency.handler";
import { GetServiceHandler } from "./GetService.handler";
import { ListServicesHandler } from "./ListServices.handler";
import { GetServiceDependenciesHandler } from "./GetServiceDependencies.handler";
import { GetServiceHealthHandler } from "./GetServiceHealth.handler";

export const CommandHandlers = [
  CreateServiceHandler,
  UpdateServiceHandler,
  DeleteServiceHandler,
  CreateServiceDependencyHandler,
  DeleteServiceDependencyHandler,
];

export const QueryHandlers = [
  GetServiceHandler,
  ListServicesHandler,
  GetServiceDependenciesHandler,
  GetServiceHealthHandler,
];
