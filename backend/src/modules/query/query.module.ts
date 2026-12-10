import { Module } from "@nestjs/common";
import { CqrsModule } from "@nestjs/cqrs";
import { TypeOrmModule } from "@nestjs/typeorm";
import { ClickHouseModule } from "@/shared/clickhouse/clickhouse.module";
import { AgentModule } from "@/modules/monitoring/agent/agent.module";

// Entities from monitoring modules
import { AgentEntity } from "@/modules/monitoring/agent/infrastructure/persistence/entities/Agent.entity";
import { MonitorEntity } from "@/modules/monitoring/uptime/infrastructure/persistence/entities/Monitor.entity";
import { StatusPageEntity } from "@/modules/monitoring/status-page/infrastructure/persistence/entities/StatusPage.entity";
import { ServiceEntity } from "@/modules/monitoring/service-map/infrastructure/persistence/entities/Service.entity";
import { NetworkNodeEntity } from "@/modules/monitoring/network-map/infrastructure/persistence/entities/NetworkNode.entity";
import { KubernetesPodEntity } from "@/modules/monitoring/kubernetes/infrastructure/persistence/entities/KubernetesPod.entity";
import { VirtualMachineEntity } from "@/modules/monitoring/vm/infrastructure/persistence/entities/VirtualMachine.entity";

// Application - Handlers
import { AllQueryHandlers } from "./application/handlers";

// Application - Services
import {
  QueryBuilderService,
  StatsAggregationService,
  QueryParserService,
} from "./application/services";

// Infrastructure - Parsers (multi-dialect query support)
import {
  TfqlLexer,
  TfqlParser,
  DialectDetector,
  PromqlParser,
  ElasticParser,
  KafkaqlParser,
  NrqlParser,
  DatadogParser,
  SplunkParser,
} from "./infrastructure/parsers";

// Infrastructure - Query Builders
import {
  AgentsQueryBuilder,
  UptimeQueryBuilder,
  StatusPageQueryBuilder,
  ServiceMapQueryBuilder,
  NetworkMapQueryBuilder,
  KubernetesQueryBuilder,
  VMQueryBuilder,
} from "./infrastructure/query-builders/postgres";
import { QueryBuilderFactory } from "./infrastructure/query-builders/base/QueryBuilderFactory";
import { ResponseNormalizer } from "./infrastructure/adapters/ResponseNormalizer";

// Presentation - Controllers
import { SignalsQueryController } from "./presentation/controllers";

@Module({
  imports: [
    CqrsModule,
    ClickHouseModule,
    AgentModule,
    TypeOrmModule.forFeature([
      AgentEntity,
      MonitorEntity,
      StatusPageEntity,
      ServiceEntity,
      NetworkNodeEntity,
      KubernetesPodEntity,
      VirtualMachineEntity,
    ]),
  ],
  controllers: [SignalsQueryController],
  providers: [
    // Query Handlers
    ...AllQueryHandlers,

    // Services
    QueryBuilderService,
    StatsAggregationService,
    QueryParserService,

    // Parsers (multi-dialect: TFQL, PromQL, Elasticsearch, Kafka, NRQL, Datadog, Splunk)
    TfqlLexer,
    TfqlParser,
    DialectDetector,
    PromqlParser,
    ElasticParser,
    KafkaqlParser,
    NrqlParser,
    DatadogParser,
    SplunkParser,

    // Infrastructure Query Builders
    AgentsQueryBuilder,
    UptimeQueryBuilder,
    StatusPageQueryBuilder,
    ServiceMapQueryBuilder,
    NetworkMapQueryBuilder,
    KubernetesQueryBuilder,
    VMQueryBuilder,

    // Infrastructure
    QueryBuilderFactory,
    ResponseNormalizer,
  ],
  exports: [
    QueryBuilderService,
    StatsAggregationService,
    QueryParserService,
    AgentsQueryBuilder,
    UptimeQueryBuilder,
    StatusPageQueryBuilder,
    ServiceMapQueryBuilder,
    NetworkMapQueryBuilder,
    KubernetesQueryBuilder,
    VMQueryBuilder,
  ],
})
export class QueryModule {}
