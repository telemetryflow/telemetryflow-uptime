export * from "./CreateDashboard.handler";
export * from "./UpdateDashboard.handler";
export * from "./DeleteDashboard.handler";
export * from "./CloneDashboard.handler";
export * from "./ShareDashboard.handler";
export * from "./ToggleFavorite.handler";
export * from "./WidgetCommands.handler";
export * from "./GetDashboard.handler";
export * from "./ListDashboards.handler";

import { CreateDashboardHandler } from "./CreateDashboard.handler";
import { UpdateDashboardHandler } from "./UpdateDashboard.handler";
import { DeleteDashboardHandler } from "./DeleteDashboard.handler";
import { CloneDashboardHandler } from "./CloneDashboard.handler";
import { ShareDashboardHandler } from "./ShareDashboard.handler";
import { ToggleFavoriteDashboardHandler } from "./ToggleFavorite.handler";
import {
  AddWidgetHandler,
  UpdateWidgetHandler,
  RemoveWidgetHandler,
} from "./WidgetCommands.handler";
import {
  GetDashboardHandler,
  GetDashboardByTokenHandler,
} from "./GetDashboard.handler";
import { ListDashboardsHandler } from "./ListDashboards.handler";

export const DashboardCommandHandlers = [
  CreateDashboardHandler,
  UpdateDashboardHandler,
  DeleteDashboardHandler,
  CloneDashboardHandler,
  ShareDashboardHandler,
  ToggleFavoriteDashboardHandler,
  AddWidgetHandler,
  UpdateWidgetHandler,
  RemoveWidgetHandler,
];

export const DashboardQueryHandlers = [
  GetDashboardHandler,
  GetDashboardByTokenHandler,
  ListDashboardsHandler,
];
