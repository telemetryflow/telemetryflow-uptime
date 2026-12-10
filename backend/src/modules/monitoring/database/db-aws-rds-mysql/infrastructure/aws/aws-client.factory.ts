import { createHash } from "crypto";
import { Injectable, Logger } from "@nestjs/common";
import {
  CloudWatchClient,
  GetMetricDataCommand,
} from "@aws-sdk/client-cloudwatch";
import { RDSClient, DescribeDBInstancesCommand } from "@aws-sdk/client-rds";
import { CloudWatchLogsClient } from "@aws-sdk/client-cloudwatch-logs";
import { STSClient, GetCallerIdentityCommand, AssumeRoleCommand } from "@aws-sdk/client-sts";
import { PIClient } from "@aws-sdk/client-pi";
import { CredentialEncryptionService } from "../encryption/credential-encryption.service";

interface CachedClients {
  cloudWatch?: CloudWatchClient;
  rds?: RDSClient;
  cloudWatchLogs?: CloudWatchLogsClient;
  pi?: PIClient;
  sts?: STSClient;
  expiresAt?: number;
}

@Injectable()
export class AwsClientFactory {
  private readonly logger = new Logger(AwsClientFactory.name);
  private readonly clientCache = new Map<string, CachedClients>();

  constructor(private readonly encryptionService: CredentialEncryptionService) {}

  async getCloudWatchClient(credential: any): Promise<CloudWatchClient> {
    const cache = await this.getOrCreateClients(credential);
    if (!cache.cloudWatch) {
      const config = await this.buildSdkConfig(credential);
      cache.cloudWatch = new CloudWatchClient(config);
    }
    return cache.cloudWatch;
  }

  async getRdsClient(credential: any): Promise<RDSClient> {
    const cache = await this.getOrCreateClients(credential);
    if (!cache.rds) {
      const config = await this.buildSdkConfig(credential);
      cache.rds = new RDSClient(config);
    }
    return cache.rds;
  }

  async getCloudWatchLogsClient(credential: any): Promise<CloudWatchLogsClient> {
    const cache = await this.getOrCreateClients(credential);
    if (!cache.cloudWatchLogs) {
      const config = await this.buildSdkConfig(credential);
      cache.cloudWatchLogs = new CloudWatchLogsClient(config);
    }
    return cache.cloudWatchLogs;
  }

  async getPiClient(credential: any): Promise<PIClient> {
    const cache = await this.getOrCreateClients(credential);
    if (!cache.pi) {
      const config = await this.buildSdkConfig(credential);
      cache.pi = new PIClient(config);
    }
    return cache.pi;
  }

  async getStsClient(credential: any): Promise<STSClient> {
    const cache = await this.getOrCreateClients(credential);
    if (!cache.sts) {
      const config = await this.buildSdkConfig(credential);
      cache.sts = new STSClient(config);
    }
    return cache.sts;
  }

  private async getOrCreateClients(credential: any): Promise<CachedClients> {
    const key = this.getCacheKey(credential);
    let cached = this.clientCache.get(key);

    if (cached?.expiresAt && Date.now() > cached.expiresAt) {
      this.clientCache.delete(key);
      cached = undefined;
    }

    if (!cached) {
      cached = {};
      this.clientCache.set(key, cached);
    }

    return cached;
  }

  private async buildSdkConfig(credential: any): Promise<any> {
    const region = credential.region || "us-east-1";

    if (credential.credentialType === "role_assumption") {
      const stsClient = new STSClient({ region });
      const assumed = await stsClient.send(new AssumeRoleCommand({
        RoleArn: credential.roleArn,
        RoleSessionName: "telemetryflow-rds-mysql",
        ExternalId: credential.externalId,
      }));

      const key = this.getCacheKey(credential);
      const cached = this.clientCache.get(key);
      if (cached) {
        cached.expiresAt = Date.now() + 50 * 60 * 1000;
      }

      return {
        region,
        credentials: {
          accessKeyId: assumed.Credentials!.AccessKeyId!,
          secretAccessKey: assumed.Credentials!.SecretAccessKey!,
          sessionToken: assumed.Credentials!.SessionToken!,
        },
      };
    }

    const secretKey = credential.encryptedSecretKey
      ? this.encryptionService.decrypt(credential.encryptedSecretKey)
      : "";

    return {
      region,
      credentials: {
        accessKeyId: credential.accessKeyId || "",
        secretAccessKey: secretKey,
      },
    };
  }

  /**
   * Hash of ALL credential material. An access key id or role ARN is not a
   * secret: keying on it alone would hand another tenant the owner's client.
   */
  private getCacheKey(credential: any): string {
    return createHash("sha256")
      .update(
        JSON.stringify([
          credential.organizationId,
          credential.credentialType,
          credential.region,
          credential.accessKeyId,
          credential.encryptedSecretKey,
          credential.roleArn,
          credential.externalId,
        ]),
      )
      .digest("hex");
  }
}
