import { Injectable, Logger } from "@nestjs/common";
import { AwsClientFactory, AwsCredentialConfig } from "./aws-client.factory";
import { GetCallerIdentityCommand } from "@aws-sdk/client-sts";

@Injectable()
export class StsService {
  private readonly logger = new Logger(StsService.name);

  constructor(private readonly clientFactory: AwsClientFactory) {}

  /**
   * Validate that the given AWS credentials are valid by calling GetCallerIdentity.
   * Returns the account ID and ARN of the caller if successful.
   */
  async validateCredential(
    credentialConfig: AwsCredentialConfig,
  ): Promise<{
    isValid: boolean;
    accountId?: string;
    arn?: string;
    userId?: string;
    error?: string;
  }> {
    try {
      const stsClient = this.clientFactory.getSTSClient(credentialConfig);
      const result = await stsClient.send(new GetCallerIdentityCommand({}));

      return {
        isValid: true,
        accountId: result.Account ?? undefined,
        arn: result.Arn ?? undefined,
        userId: result.UserId ?? undefined,
      };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : String(error);
      this.logger.warn(`Credential validation failed: ${message}`);
      return {
        isValid: false,
        error: message,
      };
    }
  }

  /**
   * Assume an IAM role and return temporary credentials.
   */
  async assumeRole(
    credentialConfig: AwsCredentialConfig & { roleArn: string },
  ): Promise<{
    accessKeyId: string;
    secretAccessKey: string;
    sessionToken: string;
    expiration: Date;
  }> {
    const stsClient = this.clientFactory.getSTSClient(credentialConfig);

    const { STSClient: _, AssumeRoleCommand, ...rest } = await import(
      "@aws-sdk/client-sts"
    );

    const result = await stsClient.send(
      new AssumeRoleCommand({
        RoleArn: credentialConfig.roleArn,
        RoleSessionName: "TelemetryFlow-RDS-PostgreSQL",
        ExternalId: credentialConfig.externalId,
        DurationSeconds: 3600,
      }),
    );

    if (!result.Credentials) {
      throw new Error("No credentials returned from AssumeRole");
    }

    return {
      accessKeyId: result.Credentials.AccessKeyId!,
      secretAccessKey: result.Credentials.SecretAccessKey!,
      sessionToken: result.Credentials.SessionToken!,
      expiration: new Date(result.Credentials.Expiration!),
    };
  }
}
