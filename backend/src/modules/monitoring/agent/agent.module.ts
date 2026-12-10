import { Module } from "@nestjs/common";
import { CqrsModule } from "@nestjs/cqrs";
import { TypeOrmModule } from "@nestjs/typeorm";
import { ApiKeysModule } from "@/modules/api-keys";

// Entities
import {
  AgentEntity,
  AgentHealthCheckEntity,
} from "./infrastructure/persistence/entities";
import { VirtualMachineEntity } from "@/modules/monitoring/vm/infrastructure/persistence/entities";

// Repositories
import { AgentRepository } from "./infrastructure/persistence/AgentRepository";
import { AgentHealthRepository } from "./infrastructure/persistence/AgentHealthRepository";
import { AGENT_REPOSITORY } from "./domain/repositories";
import { AGENT_HEALTH_REPOSITORY } from "./infrastructure/persistence/IAgentHealthRepository";

// Handlers
import {
  AgentCommandHandlers,
  AgentQueryHandlers,
} from "./application/handlers";

// Controllers
import { AgentController } from "./presentation/controllers";

// Guards
import { TfoApiKeyGuard } from "./presentation/guards/TfoApiKey.guard";

@Module({
  imports: [
    CqrsModule,
    TypeOrmModule.forFeature([AgentEntity, AgentHealthCheckEntity, VirtualMachineEntity]),
    ApiKeysModule,
  ],
  controllers: [AgentController],
  providers: [
    // Command & Query Handlers
    ...AgentCommandHandlers,
    ...AgentQueryHandlers,
    // Guards
    TfoApiKeyGuard,
    // Repositories
    {
      provide: AGENT_REPOSITORY,
      useClass: AgentRepository,
    },
    {
      provide: AGENT_HEALTH_REPOSITORY,
      useClass: AgentHealthRepository,
    },
  ],
  exports: [AGENT_REPOSITORY, AGENT_HEALTH_REPOSITORY],
})
export class AgentModule {}
