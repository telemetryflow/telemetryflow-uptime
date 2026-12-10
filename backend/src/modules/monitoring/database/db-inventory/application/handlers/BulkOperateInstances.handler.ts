import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Inject } from "@nestjs/common";
import { BulkOperateInstancesCommand } from "../commands/BulkOperateInstances.command";
import {
  IDatabaseInstanceRepository,
  DATABASE_INSTANCE_REPOSITORY,
} from "../../domain/repositories/IDatabaseInstanceRepository";
import {
  IInstanceTagRepository,
  INSTANCE_TAG_REPOSITORY,
} from "../../domain/repositories/IInstanceTagRepository";
import { DatabaseInstanceId } from "../../domain/value-objects/DatabaseInstanceId";

@CommandHandler(BulkOperateInstancesCommand)
export class BulkOperateInstancesHandler implements ICommandHandler<BulkOperateInstancesCommand> {
  constructor(
    @Inject(DATABASE_INSTANCE_REPOSITORY)
    private readonly repo: IDatabaseInstanceRepository,
    @Inject(INSTANCE_TAG_REPOSITORY)
    private readonly tagRepo: IInstanceTagRepository,
  ) {}

  async execute(cmd: BulkOperateInstancesCommand) {
    const results: Array<{ id: string; success: boolean; error?: string }> = [];

    for (const id of cmd.instanceIds) {
      try {
        const instance = await this.repo.findById(
          DatabaseInstanceId.create(id),
        );
        if (!instance || instance.organizationId !== cmd.organizationId) {
          results.push({ id, success: false, error: "Not found" });
          continue;
        }

        if (cmd.operation === "update_tags") {
          const tags =
            (cmd.payload["tags"] as Array<{ key: string; value: string }>) ??
            [];
          await this.tagRepo.replaceAllForInstance(id, tags);
        } else if (cmd.operation === "update_status") {
          instance.update({ status: cmd.payload["status"] as any });
          await this.repo.save(instance);
        } else if (cmd.operation === "delete") {
          await this.repo.softDelete(DatabaseInstanceId.create(id));
        } else if (cmd.operation === "update_collection_config") {
          instance.update({
            collectionConfig: cmd.payload["collection_config"] as any,
          });
          await this.repo.save(instance);
        }

        results.push({ id, success: true });
      } catch (e: any) {
        results.push({ id, success: false, error: e.message });
      }
    }

    return {
      results,
      total: cmd.instanceIds.length,
      succeeded: results.filter((r) => r.success).length,
    };
  }
}
