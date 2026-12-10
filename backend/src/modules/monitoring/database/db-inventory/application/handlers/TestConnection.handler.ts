import { CommandHandler, ICommandHandler, EventBus } from "@nestjs/cqrs";
import { Inject, NotFoundException } from "@nestjs/common";
import { TestConnectionCommand } from "../commands/TestConnection.command";
import { TestConnectionAdHocCommand } from "../commands/TestConnectionAdHoc.command";
import {
  IDatabaseInstanceRepository,
  DATABASE_INSTANCE_REPOSITORY,
} from "../../domain/repositories/IDatabaseInstanceRepository";
import {
  IInventoryEventRepository,
  INVENTORY_EVENT_REPOSITORY,
} from "../../domain/repositories/IInventoryEventRepository";
import { DatabaseInstanceId } from "../../domain/value-objects/DatabaseInstanceId";
import { ConnectionTesterService } from "../services/ConnectionTester.service";
import { ConnectionTestCompletedEvent } from "../../domain/events/ConnectionTestCompleted.event";
import { CredentialEncryptionService } from "../services/CredentialEncryption.service";

@CommandHandler(TestConnectionCommand)
export class TestConnectionHandler implements ICommandHandler<TestConnectionCommand> {
  constructor(
    @Inject(DATABASE_INSTANCE_REPOSITORY)
    private readonly repo: IDatabaseInstanceRepository,
    @Inject(INVENTORY_EVENT_REPOSITORY)
    private readonly eventRepo: IInventoryEventRepository,
    private readonly tester: ConnectionTesterService,
    private readonly encryption: CredentialEncryptionService,
    private readonly eventBus: EventBus,
  ) {}

  async execute(cmd: TestConnectionCommand) {
    const instance = await this.repo.findById(
      DatabaseInstanceId.create(cmd.instanceId),
    );
    if (!instance || instance.organizationId !== cmd.organizationId) {
      throw new NotFoundException("Instance not found");
    }

    const config = { ...instance.connectionConfig } as any;
    for (const field of [
      "password",
      "secretAccessKey",
      "apiSecret",
      "apiKey",
    ]) {
      if (config[field] && config[field] !== "***") {
        try {
          config[field] = this.encryption.decrypt(config[field]);
        } catch {
          // Decryption failed — password stays encrypted, connection will fail
          // with a clear error rather than a SCRAM protocol error
        }
      } else if (config[field] === "***") {
        // Password is masked — can't decrypt, return error
        return {
          success: false,
          latencyMs: 0,
          error: "Password is masked. Re-enter credentials to test connection.",
        };
      }
      // Ensure password is always a string (pg library throws SCRAM error on undefined)
      if (config[field] !== undefined && typeof config[field] !== "string") {
        config[field] = String(config[field]);
      }
    }

    const result = await this.tester.test(instance.type, config);

    if (result.success) {
      instance.markOnline(result.version?.substring(0, 50));
    } else {
      instance.markOffline();
      instance.incrementError(result.error ?? "Connection failed");
    }
    await this.repo.save(instance);

    await this.eventRepo.insert({
      timestamp: new Date(),
      eventType: "connection_test",
      instanceId: instance.id.value,
      instanceType: instance.type,
      instanceName: instance.name,
      actor: "manual",
      details: result.success
        ? `ok latency=${result.latencyMs}ms`
        : (result.error ?? "failed"),
      organizationId: cmd.organizationId,
    });

    this.eventBus.publish(
      new ConnectionTestCompletedEvent(
        instance.id.value,
        result.success,
        result.latencyMs,
        result.error,
      ),
    );

    return result;
  }
}

@CommandHandler(TestConnectionAdHocCommand)
export class TestConnectionAdHocHandler implements ICommandHandler<TestConnectionAdHocCommand> {
  constructor(private readonly tester: ConnectionTesterService) {}

  async execute(cmd: TestConnectionAdHocCommand) {
    return this.tester.test(cmd.type, cmd.connectionConfig as any);
  }
}
