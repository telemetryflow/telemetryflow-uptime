import { ListServiceIntelligenceHandler } from "./ListServiceIntelligence.handler";
import { GetServiceResourcesHandler } from "./GetServiceResources.handler";
import { GetServiceRedUseHandler } from "./GetServiceRedUse.handler";
import { GetServiceCorrelationsHandler } from "./GetServiceCorrelations.handler";
import { GetServiceNetworkHandler } from "./GetServiceNetwork.handler";
import { GetServiceBackendsHandler } from "./GetServiceBackends.handler";

export const QueryHandlers = [
  ListServiceIntelligenceHandler,
  GetServiceResourcesHandler,
  GetServiceRedUseHandler,
  GetServiceCorrelationsHandler,
  GetServiceNetworkHandler,
  GetServiceBackendsHandler,
];

export {
  ListServiceIntelligenceHandler,
  GetServiceResourcesHandler,
  GetServiceRedUseHandler,
  GetServiceCorrelationsHandler,
  GetServiceNetworkHandler,
  GetServiceBackendsHandler,
};
