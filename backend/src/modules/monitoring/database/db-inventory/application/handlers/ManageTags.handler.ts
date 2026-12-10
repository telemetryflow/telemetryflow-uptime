import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Inject, NotFoundException } from "@nestjs/common";
import { ManageTagsCommand } from "../commands/ManageTags.command";
import {
  IDatabaseInstanceRepository,
  DATABASE_INSTANCE_REPOSITORY,
} from "../../domain/repositories/IDatabaseInstanceRepository";
import {
  IInstanceTagRepository,
  INSTANCE_TAG_REPOSITORY,
} from "../../domain/repositories/IInstanceTagRepository";
import { DatabaseInstanceId } from "../../domain/value-objects/DatabaseInstanceId";

@CommandHandler(ManageTagsCommand)
export class ManageTagsHandler implements ICommandHandler<ManageTagsCommand> {
  constructor(
    @Inject(DATABASE_INSTANCE_REPOSITORY)
    private readonly repo: IDatabaseInstanceRepository,
    @Inject(INSTANCE_TAG_REPOSITORY)
    private readonly tagRepo: IInstanceTagRepository,
  ) {}

  async execute(cmd: ManageTagsCommand) {
    const instance = await this.repo.findById(
      DatabaseInstanceId.create(cmd.instanceId),
    );
    if (!instance || instance.organizationId !== cmd.organizationId) {
      throw new NotFoundException("Instance not found");
    }

    if (cmd.action === "replace") {
      await this.tagRepo.replaceAllForInstance(cmd.instanceId, cmd.tags ?? []);
    } else if (cmd.action === "merge") {
      for (const tag of cmd.tags ?? []) {
        instance.addTag(tag.key, tag.value);
      }
      await this.tagRepo.replaceAllForInstance(
        cmd.instanceId,
        instance.tags.map((t) => ({ key: t.key, value: t.value })),
      );
    } else if (cmd.action === "delete_key" && cmd.key) {
      await this.tagRepo.deleteByInstanceAndKey(cmd.instanceId, cmd.key);
    }
  }
}
