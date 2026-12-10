import { Module } from "@nestjs/common";
import { CqrsModule } from "@nestjs/cqrs";

import { ServiceIntelligenceController } from "./presentation/controllers/ServiceIntelligence.controller";
import { QueryHandlers } from "./application/handlers";

/**
 * Service Intelligence Module — Phase 1 (Discover Services).
 *
 * Thin, read-only module. Reuses the query module's GetServiceTopologyQuery
 * via the shared QueryBus (registered globally by CqrsModule), so it owns no
 * repositories, entities, or SQL of its own.
 */
@Module({
  imports: [CqrsModule],
  controllers: [ServiceIntelligenceController],
  providers: [...QueryHandlers],
})
export class ServiceIntelligenceModule {}
