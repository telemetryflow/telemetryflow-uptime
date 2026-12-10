import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { BadRequestException, Inject, Logger } from "@nestjs/common";
import { UploadArtifactCommand } from "../commands/UploadArtifact.command";
import {
  IErrorArtifactRepository,
  ERROR_ARTIFACT_REPOSITORY,
} from "../../domain/repositories/IErrorArtifactRepository";
import { isArtifactKind } from "../../symbolication/artifactValidation";

/**
 * UploadArtifactHandler — validates the artifact kind + body (size cap in the
 * repository via decodeArtifactContent) and stores it for the release.
 */
@CommandHandler(UploadArtifactCommand)
export class UploadArtifactHandler
  implements ICommandHandler<UploadArtifactCommand>
{
  private readonly logger = new Logger(UploadArtifactHandler.name);

  constructor(
    @Inject(ERROR_ARTIFACT_REPOSITORY)
    private readonly artifacts: IErrorArtifactRepository,
  ) {}

  async execute(command: UploadArtifactCommand) {
    const { tenantId, releaseVersion, input } = command;

    if (!isArtifactKind(input.kind)) {
      throw new BadRequestException(`Unsupported artifact kind: ${input.kind}`);
    }
    if (!input.name || input.name.trim().length === 0) {
      throw new BadRequestException("Artifact name is required");
    }

    const row = await this.artifacts.upsertArtifact(tenantId, releaseVersion, {
      kind: input.kind,
      name: input.name,
      debugId: input.debugId ?? null,
      contentBase64: input.contentBase64,
    });

    this.logger.debug(`Uploaded ${input.kind}/${input.name} for ${releaseVersion}`);
    return { data: row };
  }
}
