import { GetProbeTreeHandler } from './GetProbeTree.handler';
import { GetHealthMapHandler } from './GetHealthMap.handler';
import { ListInfraDevicesHandler } from './ListInfraDevices.handler';
import { ListSensorTypesHandler } from './ListSensorTypes.handler';
import { ListDeviceTemplatesHandler } from './ListDeviceTemplates.handler';
import { ListDeviceSensorsHandler } from './ListDeviceSensors.handler';
import { GetSensorReadingsHandler } from './GetSensorReadings.handler';
import { CreateSensorHandler } from './CreateSensor.handler';
import { UpdateSensorHandler } from './UpdateSensor.handler';
import { DeleteSensorHandler } from './DeleteSensor.handler';
import { CreateDiscoveryJobHandler } from './CreateDiscoveryJob.handler';
import { ListDiscoveryJobsHandler } from './ListDiscoveryJobs.handler';
import { GetDiscoveryJobHandler } from './GetDiscoveryJob.handler';
import { SubmitDiscoveryResultsHandler } from './SubmitDiscoveryResults.handler';
import { CreateDeviceTemplateHandler } from './CreateDeviceTemplate.handler';
import { UpdateDeviceTemplateHandler } from './UpdateDeviceTemplate.handler';
import { DeleteDeviceTemplateHandler } from './DeleteDeviceTemplate.handler';
import { GetDeviceSlaHandler } from './GetDeviceSla.handler';
import { GetGroupSlaHandler } from './GetGroupSla.handler';

export const NetworkInfrastructureHandlers = [
  GetProbeTreeHandler,
  GetHealthMapHandler,
  ListInfraDevicesHandler,
  ListSensorTypesHandler,
  ListDeviceTemplatesHandler,
  ListDeviceSensorsHandler,
  GetSensorReadingsHandler,
  CreateSensorHandler,
  UpdateSensorHandler,
  DeleteSensorHandler,
  CreateDiscoveryJobHandler,
  ListDiscoveryJobsHandler,
  GetDiscoveryJobHandler,
  SubmitDiscoveryResultsHandler,
  CreateDeviceTemplateHandler,
  UpdateDeviceTemplateHandler,
  DeleteDeviceTemplateHandler,
  GetDeviceSlaHandler,
  GetGroupSlaHandler,
];

export {
  GetProbeTreeHandler,
  GetHealthMapHandler,
  ListInfraDevicesHandler,
  ListSensorTypesHandler,
  ListDeviceTemplatesHandler,
  ListDeviceSensorsHandler,
  GetSensorReadingsHandler,
  CreateSensorHandler,
  UpdateSensorHandler,
  DeleteSensorHandler,
  CreateDiscoveryJobHandler,
  ListDiscoveryJobsHandler,
  GetDiscoveryJobHandler,
  SubmitDiscoveryResultsHandler,
  CreateDeviceTemplateHandler,
  UpdateDeviceTemplateHandler,
  DeleteDeviceTemplateHandler,
  GetDeviceSlaHandler,
  GetGroupSlaHandler,
};
