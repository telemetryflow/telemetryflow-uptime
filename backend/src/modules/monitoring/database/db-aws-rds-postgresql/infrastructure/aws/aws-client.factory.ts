import { createHash } from "crypto";
import { Injectable, Logger } from "@nestjs/common";
import {
  CloudWatchClient,
  CloudWatchClientConfig,
} from "@aws-sdk/client-cloudwatch";
import {
  RDSClient,
  RDSClientConfig,
} from "@aws-sdk/client-rds";
import {
  CloudWatchLogsClient,
  CloudWatchLogsClientConfig,
} from "@aws-sdk/client-cloudwatch-logs";
import {
  PIClient,
  PIClientConfig,
} from "@aws-sdk/client-pi";
import {
  STSClient,
  STSClientConfig,
  AssumeRoleCommand,
  Credentials,
} from "@aws-sdk/client-sts";

export interface AwsCredentialConfig {
  region: string;
  accessKeyId?: string;
  secretAccessKey?: string;
  sessionToken?: string;
  roleArn?: string;
  externalId?: string;
}

interface CachedAssumedCredentials {
  credentials: Credentials;
  expiresAt: Date;
}

@Injectable()
export class AwsClientFactory {
  private readonly logger = new Logger(AwsClientFactory.name);

  private readonly cloudWatchClients = new Map<string, CloudWatchClient>();
  private readonly rdsClients = new Map<string, RDSClient>();
  private readonly cloudWatchLogsClients = new Map<string, CloudWatchLogsClient>();
  private readonly piClients = new Map<string, PIClient>();
  private readonly stsClients = new Map<string, STSClient>();

  private readonly assumedCredentialsCache = new Map<string, CachedAssumedCredentials>();

  /**
   * Hash of ALL credential material. An access key id or role ARN is not a
   * secret: keying on it alone would hand another tenant the owner's client.
   */
  private buildCacheKey(config: AwsCredentialConfig): string {
    return createHash("sha256")
      .update(
        JSON.stringify([
          config.region,
          config.accessKeyId,
          config.secretAccessKey,
          config.sessionToken,
          config.roleArn,
          config.externalId,
        ]),
      )
      .digest("hex");
  }

  /**
   * Resolve credentials, handling role assumption if roleArn is provided.
   */
  private async resolveCredentials(
    config: AwsCredentialConfig,
  ): Promise<{
    accessKeyId: string;
    secretAccessKey: string;
    sessionToken?: string;
  }> {
    // Direct credentials provided
    if (config.accessKeyId && config.secretAccessKey && !config.roleArn) {
      return {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
        sessionToken: config.sessionToken,
      };
    }

    // Role assumption required
    if (config.roleArn) {
      const cacheKey = this.buildCacheKey(config);

      // Check cache
      const cached = this.assumedCredentialsCache.get(cacheKey);
      if (
        cached &&
        cached.credentials.Expiration &&
        new Date(cached.credentials.Expiration) > new Date(Date.now() + 5 * 60 * 1000) // 5 min buffer
      ) {
        return {
          accessKeyId: cached.credentials.AccessKeyId!,
          secretAccessKey: cached.credentials.SecretAccessKey!,
          sessionToken: cached.credentials.SessionToken,
        };
      }

      // Assume role
      const stsClient = this.getSTSClient(config);
      const assumeRoleParams: Record<string, string> = {
        RoleArn: config.roleArn,
        RoleSessionName: "TelemetryFlow-RDS-PostgreSQL",
      };
      if (config.externalId) {
        assumeRoleParams.ExternalId = config.externalId;
      }

      try {
        const result = await stsClient.send(
          new AssumeRoleCommand({
            RoleArn: config.roleArn,
            RoleSessionName: "TelemetryFlow-RDS-PostgreSQL",
            ExternalId: config.externalId,
            DurationSeconds: 3600,
          }),
        );

        if (!result.Credentials) {
          throw new Error("No credentials returned from AssumeRole");
        }

        // Cache the credentials
        this.assumedCredentialsCache.set(cacheKey, {
          credentials: result.Credentials,
          expiresAt: new Date(result.Credentials.Expiration!),
        });

        return {
          accessKeyId: result.Credentials.AccessKeyId!,
          secretAccessKey: result.Credentials.SecretAccessKey!,
          sessionToken: result.Credentials.SessionToken,
        };
      } catch (error) {
        this.logger.error(
          `Failed to assume role ${config.roleArn}: ${error instanceof Error ? error.message : String(error)}`,
        );
        throw error;
      }
    }

    // Use default credential chain (SDK default)
    return {
      accessKeyId: config.accessKeyId ?? "",
      secretAccessKey: config.secretAccessKey ?? "",
      sessionToken: config.sessionToken,
    };
  }

  private buildSdkCredentialConfig(credentials: {
    accessKeyId: string;
    secretAccessKey: string;
    sessionToken?: string;
  }): { credentials: { accessKeyId: string; secretAccessKey: string; sessionToken?: string } } | {} {
    if (!credentials.accessKeyId || !credentials.secretAccessKey) {
      // Let SDK use default credential provider chain
      return {};
    }
    return {
      credentials: {
        accessKeyId: credentials.accessKeyId,
        secretAccessKey: credentials.secretAccessKey,
        sessionToken: credentials.sessionToken,
      },
    };
  }

  /**
   * Get or create a CloudWatch client for the given credential config.
   */
  async getCloudWatchClient(config: AwsCredentialConfig): Promise<CloudWatchClient> {
    const key = this.buildCacheKey(config);
    const existing = this.cloudWatchClients.get(key);
    if (existing) return existing;

    const credentials = await this.resolveCredentials(config);
    const clientConfig: CloudWatchClientConfig = {
      region: config.region,
      ...this.buildSdkCredentialConfig(credentials),
    };

    const client = new CloudWatchClient(clientConfig);
    this.cloudWatchClients.set(key, client);
    return client;
  }

  /**
   * Get or create an RDS client for the given credential config.
   */
  async getRDSClient(config: AwsCredentialConfig): Promise<RDSClient> {
    const key = this.buildCacheKey(config);
    const existing = this.rdsClients.get(key);
    if (existing) return existing;

    const credentials = await this.resolveCredentials(config);
    const clientConfig: RDSClientConfig = {
      region: config.region,
      ...this.buildSdkCredentialConfig(credentials),
    };

    const client = new RDSClient(clientConfig);
    this.rdsClients.set(key, client);
    return client;
  }

  /**
   * Get or create a CloudWatch Logs client for the given credential config.
   */
  async getCloudWatchLogsClient(config: AwsCredentialConfig): Promise<CloudWatchLogsClient> {
    const key = this.buildCacheKey(config);
    const existing = this.cloudWatchLogsClients.get(key);
    if (existing) return existing;

    const credentials = await this.resolveCredentials(config);
    const clientConfig: CloudWatchLogsClientConfig = {
      region: config.region,
      ...this.buildSdkCredentialConfig(credentials),
    };

    const client = new CloudWatchLogsClient(clientConfig);
    this.cloudWatchLogsClients.set(key, client);
    return client;
  }

  /**
   * Get or create a Performance Insights client for the given credential config.
   */
  async getPIClient(config: AwsCredentialConfig): Promise<PIClient> {
    const key = this.buildCacheKey(config);
    const existing = this.piClients.get(key);
    if (existing) return existing;

    const credentials = await this.resolveCredentials(config);
    const clientConfig: PIClientConfig = {
      region: config.region,
      ...this.buildSdkCredentialConfig(credentials),
    };

    const client = new PIClient(clientConfig);
    this.piClients.set(key, client);
    return client;
  }

  /**
   * Get or create an STS client (always uses base credentials, never assumed).
   */
  getSTSClient(config: AwsCredentialConfig): STSClient {
    const key = this.buildCacheKey(config);
    const existing = this.stsClients.get(key);
    if (existing) return existing;

    const clientConfig: STSClientConfig = {
      region: config.region,
    };

    if (config.accessKeyId && config.secretAccessKey) {
      clientConfig.credentials = {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
        sessionToken: config.sessionToken,
      };
    }

    const client = new STSClient(clientConfig);
    this.stsClients.set(key, client);
    return client;
  }

  /**
   * Clear all cached clients and assumed credentials for a specific credential key.
   */
  clearForCredential(credentialId: string): void {
    // This is a placeholder for per-credential invalidation.
    // In practice, credential rotation may require clearing all clients.
    this.logger.log(`Clearing cached AWS clients (full flush)`);
    this.cloudWatchClients.clear();
    this.rdsClients.clear();
    this.cloudWatchLogsClients.clear();
    this.piClients.clear();
    this.assumedCredentialsCache.clear();
  }

  /**
   * Clear all cached clients.
   */
  clearAll(): void {
    this.cloudWatchClients.clear();
    this.rdsClients.clear();
    this.cloudWatchLogsClients.clear();
    this.piClients.clear();
    this.stsClients.clear();
    this.assumedCredentialsCache.clear();
  }
}
