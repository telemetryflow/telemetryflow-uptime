import { Module } from "@nestjs/common";
import { CqrsModule } from "@nestjs/cqrs";
import { TypeOrmModule } from "@nestjs/typeorm";

// Entities
import { VirtualMachineEntity } from "./infrastructure/persistence/entities";
import { OrganizationEntity } from "@/modules/tenancy/infrastructure/persistence/entities/Organization.entity";

// Repositories
import { VMRepository } from "./infrastructure/persistence";

// Controllers
import { VMController } from "./presentation/controllers";

// Repository tokens
import { VM_REPOSITORY } from "./domain/repositories";

// Handlers
import { VMCommandHandlers, VMQueryHandlers, VMEventHandlers } from "./application/handlers";

@Module({
  imports: [CqrsModule, TypeOrmModule.forFeature([VirtualMachineEntity, OrganizationEntity])],
  controllers: [VMController],
  providers: [
    // Command Handlers
    ...VMCommandHandlers,
    // Query Handlers
    ...VMQueryHandlers,
    // Event Handlers (e.g. sync VM from agent heartbeat)
    ...VMEventHandlers,
    // Repositories
    {
      provide: VM_REPOSITORY,
      useClass: VMRepository,
    },
  ],
  exports: [VM_REPOSITORY],
})
export class VMModule {}
