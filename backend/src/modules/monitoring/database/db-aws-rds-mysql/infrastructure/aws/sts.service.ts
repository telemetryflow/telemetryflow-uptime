import { Injectable, Logger } from "@nestjs/common";
import { AwsClientFactory } from "./aws-client.factory";

@Injectable()
export class StsService {
  private readonly logger = new Logger(StsService.name);

  constructor(private readonly clientFactory: AwsClientFactory) {}

  async validateCredential(credential: any): Promise<{ valid: boolean; accountId?: string; arn?: string; error?: string }> {
    try {
      const stsClient = await this.clientFactory.getStsClient(credential);
      const { GetCallerIdentityCommand } = await import("@aws-sdk/client-sts");
      const result = await stsClient.send(new GetCallerIdentityCommand({}));

      this.logger.log(`Credential validated: account=${result.Account}, arn=${result.Arn}`);
      return {
        valid: true,
        accountId: result.Account ?? undefined,
        arn: result.Arn ?? undefined,
      };
    } catch (error: any) {
      this.logger.warn(`Credential validation failed: ${error.message}`);
      return { valid: false, error: error.message };
    }
  }
}
