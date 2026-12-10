import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { CqrsModule } from "@nestjs/cqrs";
import { ScheduleModule } from "@nestjs/schedule";

import { NetworkNodeEntity } from "./infrastructure/persistence/entities/NetworkNode.entity";
import { NetworkConnectionEntity } from "./infrastructure/persistence/entities/NetworkConnection.entity";
import { NetworkTrafficEntity } from "./infrastructure/persistence/entities/NetworkTraffic.entity";
import { NetworkPathEntity } from "./infrastructure/persistence/entities/NetworkPath.entity";
import { SnmpDeviceConfigEntity } from "./infrastructure/persistence/entities/SnmpDeviceConfig.entity";
import { NetworkMapController } from "./presentation/controllers/NetworkMap.controller";
import { NetworkNodeRepository } from "./infrastructure/persistence/NetworkNodeRepository";
import { NetworkConnectionRepository } from "./infrastructure/persistence/NetworkConnectionRepository";
import {
  NetworkTrafficRepository,
  NETWORK_TRAFFIC_REPOSITORY,
} from "./infrastructure/persistence/NetworkTrafficRepository";
import {
  NetworkPathRepository,
  NETWORK_PATH_REPOSITORY,
} from "./infrastructure/persistence/NetworkPathRepository";
import {
  NETWORK_NODE_REPOSITORY,
  NETWORK_CONNECTION_REPOSITORY,
} from "./domain/repositories";
import {
  NetworkMapCommandHandlers,
  NetworkMapQueryHandlers,
} from "./application/handlers";
import { NetworkDiscoveryService } from "./infrastructure/services/NetworkDiscoveryService";
import { SnmpDiscoveryService } from "./infrastructure/services/SnmpDiscoveryService";
import { EbpfIngestionService } from "./infrastructure/services/EbpfIngestionService";
import { InterfaceMetricsIngestionService } from "./infrastructure/services/InterfaceMetricsIngestionService";
import { NetworkAlertEventHandlers } from "./application/event-handlers/NetworkAlert.handlers";
import { AlertingModule } from "@/modules/alerting/alerting.module";
import { KubernetesTrafficModule } from "@/modules/monitoring/kubernetes/traffic/kubernetes-traffic.module";

@Module({
  imports: [
    TypeOrmModule.forFeature([
      NetworkNodeEntity,
      NetworkConnectionEntity,
      NetworkTrafficEntity,
      NetworkPathEntity,
      SnmpDeviceConfigEntity,
    ]),
    CqrsModule,
    ScheduleModule.forRoot(),
    AlertingModule, // provides ALERT_INSTANCE_REPOSITORY for the network→alert bridge
    KubernetesTrafficModule, // provides TrafficIngestionService for the k8s-flows fan-out
  ],
  controllers: [NetworkMapController],
  providers: [
    // Repository bindings (token → implementation)
    { provide: NETWORK_NODE_REPOSITORY, useClass: NetworkNodeRepository },
    {
      provide: NETWORK_CONNECTION_REPOSITORY,
      useClass: NetworkConnectionRepository,
    },
    { provide: NETWORK_TRAFFIC_REPOSITORY, useClass: NetworkTrafficRepository },
    { provide: NETWORK_PATH_REPOSITORY, useClass: NetworkPathRepository },
    // Direct class providers (for injection by class token)
    NetworkNodeRepository,
    NetworkConnectionRepository,
    NetworkTrafficRepository,
    NetworkPathRepository,
    // Discovery / ingestion services
    NetworkDiscoveryService,   // OTEL trace-based auto-discovery (every 5 min)
    SnmpDiscoveryService,      // SNMP polling for routers/switches/firewalls (every 1 min)
    EbpfIngestionService,      // eBPF flow/DNS ingestion from TelemetryFlow Agents
    InterfaceMetricsIngestionService, // SNMP interface-metric ingestion (IF-MIB)
    // CQRS handlers
    ...NetworkMapCommandHandlers,
    ...NetworkMapQueryHandlers,
    // NWM Wave 4 — network-health → alerting event handlers
    ...NetworkAlertEventHandlers,
  ],
  exports: [
    NETWORK_NODE_REPOSITORY,
    NETWORK_CONNECTION_REPOSITORY,
    NETWORK_TRAFFIC_REPOSITORY,
    NETWORK_PATH_REPOSITORY,
    NetworkNodeRepository,
    NetworkConnectionRepository,
    NetworkTrafficRepository,
    NetworkPathRepository,
    NetworkDiscoveryService,
    SnmpDiscoveryService,
    EbpfIngestionService,
    InterfaceMetricsIngestionService,
  ],
})
export class NetworkMapModule {}
