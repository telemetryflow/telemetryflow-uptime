import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Inject, NotFoundException, BadRequestException } from "@nestjs/common";
import { resolveTxt } from "dns/promises";
import { VerifyCustomDomainCommand } from "../commands";
import {
  IStatusPageRepository,
  STATUS_PAGE_REPOSITORY,
} from "../../domain/repositories/IStatusPageRepository";
import { StatusPage } from "../../domain/aggregates/StatusPage";

@CommandHandler(VerifyCustomDomainCommand)
export class VerifyCustomDomainHandler
  implements ICommandHandler<VerifyCustomDomainCommand>
{
  constructor(
    @Inject(STATUS_PAGE_REPOSITORY)
    private readonly statusPageRepository: IStatusPageRepository,
  ) {}

  async execute(command: VerifyCustomDomainCommand): Promise<StatusPage> {
    const statusPage = await this.statusPageRepository.findById(
      command.statusPageId,
    );

    if (
      !statusPage ||
      statusPage.organizationId !== command.organizationId
    ) {
      throw new NotFoundException("Status page not found");
    }

    const custom = statusPage.customDomain;
    if (!custom?.domain) {
      throw new BadRequestException("No custom domain configured");
    }

    await this.assertDnsOwnership(custom.domain, custom.verificationToken);

    statusPage.verifyCustomDomain();

    await this.statusPageRepository.save(statusPage);

    return statusPage;
  }

  private async assertDnsOwnership(domain: string, token?: string): Promise<void> {
    const name = `_telemetryflow-verify.${domain}`;
    const records = await resolveTxt(name).catch((): string[][] => []);
    if (!token || !records.some((chunks) => chunks.join("") === token)) {
      throw new BadRequestException(
        `Domain ownership not proven: publish a TXT record at ${name} containing the verification token`,
      );
    }
  }
}
