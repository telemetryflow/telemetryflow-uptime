import { CreateRumAppHandler } from './CreateRumApp.handler';
import { UpdateRumAppHandler } from './UpdateRumApp.handler';
import { DeleteRumAppHandler } from './DeleteRumApp.handler';
import { RotateRumAppKeyHandler } from './RotateRumAppKey.handler';
import { GetRumAppHandler } from './GetRumApp.handler';
import { ListRumAppsHandler } from './ListRumApps.handler';
import { GetRumOverviewHandler } from './GetRumOverview.handler';
import { GetRumTimeseriesHandler } from './GetRumTimeseries.handler';
import { ListRumSessionsHandler } from './ListRumSessions.handler';
import { GetRumSessionHandler } from './GetRumSession.handler';
import { ListRumViewsHandler } from './ListRumViews.handler';
import { ListRumErrorsHandler } from './ListRumErrors.handler';
import { GetRumErrorGroupHandler } from './GetRumErrorGroup.handler';
import { ListRumResourcesHandler } from './ListRumResources.handler';

export { CreateRumAppHandler } from './CreateRumApp.handler';
export { UpdateRumAppHandler } from './UpdateRumApp.handler';
export { DeleteRumAppHandler } from './DeleteRumApp.handler';
export { RotateRumAppKeyHandler } from './RotateRumAppKey.handler';
export { GetRumAppHandler } from './GetRumApp.handler';
export { ListRumAppsHandler } from './ListRumApps.handler';
export { GetRumOverviewHandler } from './GetRumOverview.handler';
export { GetRumTimeseriesHandler } from './GetRumTimeseries.handler';
export { ListRumSessionsHandler } from './ListRumSessions.handler';
export { GetRumSessionHandler } from './GetRumSession.handler';
export { ListRumViewsHandler } from './ListRumViews.handler';
export { ListRumErrorsHandler } from './ListRumErrors.handler';
export { GetRumErrorGroupHandler } from './GetRumErrorGroup.handler';
export { ListRumResourcesHandler } from './ListRumResources.handler';

export const CommandHandlers = [
  CreateRumAppHandler,
  UpdateRumAppHandler,
  DeleteRumAppHandler,
  RotateRumAppKeyHandler,
];

export const QueryHandlers = [
  GetRumAppHandler,
  ListRumAppsHandler,
  GetRumOverviewHandler,
  GetRumTimeseriesHandler,
  ListRumSessionsHandler,
  GetRumSessionHandler,
  ListRumViewsHandler,
  ListRumErrorsHandler,
  GetRumErrorGroupHandler,
  ListRumResourcesHandler,
];
