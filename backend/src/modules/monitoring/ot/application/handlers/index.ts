import { GetOtOverviewHandler } from './GetOtOverview.handler';
import { ListOtDevicesHandler } from './ListOtDevices.handler';
import { ListOtAssetsHandler } from './ListOtAssets.handler';
import { ListOtTagsHandler } from './ListOtTags.handler';
import { GetOtTagValuesHandler } from './GetOtTagValues.handler';
import { ListOtAlarmsHandler } from './ListOtAlarms.handler';
import { GetOtPurdueZonesHandler } from './GetOtPurdueZones.handler';

export const OtQueryHandlers = [
  GetOtOverviewHandler,
  ListOtDevicesHandler,
  ListOtAssetsHandler,
  ListOtTagsHandler,
  GetOtTagValuesHandler,
  ListOtAlarmsHandler,
  GetOtPurdueZonesHandler,
];

export {
  GetOtOverviewHandler,
  ListOtDevicesHandler,
  ListOtAssetsHandler,
  ListOtTagsHandler,
  GetOtTagValuesHandler,
  ListOtAlarmsHandler,
  GetOtPurdueZonesHandler,
};
