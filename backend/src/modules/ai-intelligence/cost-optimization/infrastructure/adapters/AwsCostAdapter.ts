import { Injectable, Logger } from "@nestjs/common";
import { createHmac, createHash } from "crypto";
import { assertCloudRegion } from "@/shared/ssrf-guard";
import type {
  ICloudCostAdapter,
  AdapterCostLineItem,
} from "./ICloudCostAdapter";

@Injectable()
export class AwsCostAdapter implements ICloudCostAdapter {
  private readonly logger = new Logger(AwsCostAdapter.name);

  getProviderName(): string {
    return "aws";
  }

  async testConnection(
    credentials: Record<string, any>,
  ): Promise<{ success: boolean; message?: string }> {
    try {
      await this.callSts(credentials, "GetCallerIdentity", {});
      return { success: true };
    } catch (err: any) {
      return { success: false, message: err.message };
    }
  }

  async fetchCostData(
    account: {
      id: string;
      credentials: Record<string, any>;
      config: Record<string, any>;
    },
    dateRange: { from: Date; to: Date },
  ): Promise<AdapterCostLineItem[]> {
    try {
      const assumed = await this.assumeRole(account.credentials);
      const body = JSON.stringify({
        TimePeriod: {
          Start: this.toDateStr(dateRange.from),
          End: this.toDateStr(dateRange.to),
        },
        Granularity: "DAILY",
        GroupBy: [
          { Type: "DIMENSION", Key: "SERVICE" },
          { Type: "DIMENSION", Key: "REGION" },
        ],
        Metrics: ["UnblendedCost", "UsageQuantity"],
      });

      const region = assertCloudRegion(account.credentials.region, "us-east-1");
      const resp = await this.signedRequest(
        assumed,
        region,
        "ce",
        "POST",
        `https://ce.${region}.amazonaws.com/`,
        "AWSInsightsIndexService.GetCostAndUsage",
        body,
      );

      const data = (await resp.json()) as any;
      return (data.ResultsByTime ?? []).flatMap((result: any) =>
        (result.Groups ?? []).map((group: any) => {
          const [service, region2] = group.Keys ?? [];
          const costAmount = Number(group.Metrics?.UnblendedCost?.Amount ?? 0);
          const usageAmount = Number(group.Metrics?.UsageQuantity?.Amount ?? 0);
          return {
            timestamp: new Date(result.TimePeriod?.Start ?? dateRange.from),
            cloudAccountId: account.id,
            provider: "aws",
            serviceName: service ?? "unknown",
            serviceCategory: this.categorizeService(service ?? ""),
            region: region2 ?? region,
            resourceId: "",
            usageAmount,
            usageUnit: group.Metrics?.UsageQuantity?.Unit ?? "count",
            costAmount,
            costCurrency: group.Metrics?.UnblendedCost?.Unit ?? "USD",
            costUsd: costAmount,
            pricingModel: "on-demand" as const,
            allocationTags: {},
          };
        }),
      );
    } catch (err: any) {
      this.logger.error(
        `AWS fetchCostData failed for account ${account.id}: ${err.message}`,
      );
      return [];
    }
  }

  private async assumeRole(
    credentials: Record<string, any>,
  ): Promise<Record<string, string>> {
    const region = assertCloudRegion(credentials.region, "us-east-1");
    const params = new URLSearchParams({
      Action: "AssumeRole",
      Version: "2011-06-15",
      RoleArn: credentials.roleArn,
      RoleSessionName: `telemetryflow-cost`,
      ...(credentials.externalId ? { ExternalId: credentials.externalId } : {}),
    });

    const resp = await this.stsRequest(credentials, region, params.toString());
    const text = await resp.text();
    const accessKeyId = this.extractXml(text, "AccessKeyId");
    const secretAccessKey = this.extractXml(text, "SecretAccessKey");
    const sessionToken = this.extractXml(text, "SessionToken");
    return { accessKeyId, secretAccessKey, sessionToken, region };
  }

  private async callSts(
    credentials: Record<string, any>,
    action: string,
    _params: Record<string, any>,
  ): Promise<any> {
    const region = assertCloudRegion(credentials.region, "us-east-1");
    const params = new URLSearchParams({
      Action: action,
      Version: "2011-06-15",
    });
    const resp = await this.stsRequest(credentials, region, params.toString());
    return resp.json();
  }

  private async stsRequest(
    credentials: Record<string, any>,
    region: string,
    body: string,
  ): Promise<Response> {
    const host = `sts.${region}.amazonaws.com`;
    const url = `https://${host}/`;
    return this.awsSignedFetch(
      credentials.accessKeyId,
      credentials.secretAccessKey,
      undefined,
      region,
      "sts",
      "POST",
      url,
      {},
      body,
      "application/x-www-form-urlencoded",
    );
  }

  private async signedRequest(
    assumed: Record<string, string>,
    region: string,
    service: string,
    method: string,
    url: string,
    amzTarget: string,
    body: string,
  ): Promise<Response> {
    return this.awsSignedFetch(
      assumed.accessKeyId,
      assumed.secretAccessKey,
      assumed.sessionToken,
      region,
      service,
      method,
      url,
      { "X-Amz-Target": amzTarget },
      body,
      "application/x-amz-json-1.1",
    );
  }

  private async awsSignedFetch(
    accessKeyId: string,
    secretAccessKey: string,
    sessionToken: string | undefined,
    region: string,
    service: string,
    method: string,
    url: string,
    extraHeaders: Record<string, string>,
    body: string,
    contentType: string,
  ): Promise<Response> {
    const parsedUrl = new URL(url);
    const now = new Date();
    const amzDate = now
      .toISOString()
      .replace(/[:-]/g, "")
      .replace(/\.\d{3}Z$/, "Z");
    const dateStamp = amzDate.slice(0, 8);

    const headers: Record<string, string> = {
      "Content-Type": contentType,
      Host: parsedUrl.host,
      "X-Amz-Date": amzDate,
      ...extraHeaders,
    };
    if (sessionToken) headers["X-Amz-Security-Token"] = sessionToken;

    const signedHeaderNames = Object.keys(headers)
      .map((k) => k.toLowerCase())
      .sort();
    const signedHeaders = signedHeaderNames.join(";");
    const canonicalHeaders =
      signedHeaderNames
        .map(
          (k) =>
            `${k}:${headers[Object.keys(headers).find((h) => h.toLowerCase() === k)!]}`,
        )
        .join("\n") + "\n";
    const payloadHash = createHash("sha256").update(body).digest("hex");
    const canonicalRequest = [
      method,
      parsedUrl.pathname,
      "",
      canonicalHeaders,
      signedHeaders,
      payloadHash,
    ].join("\n");

    const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
    const strToSign = [
      "AWS4-HMAC-SHA256",
      amzDate,
      credentialScope,
      createHash("sha256").update(canonicalRequest).digest("hex"),
    ].join("\n");

    const signingKey = this.getSigningKey(
      secretAccessKey,
      dateStamp,
      region,
      service,
    );
    const signature = createHmac("sha256", signingKey)
      .update(strToSign)
      .digest("hex");

    headers["Authorization"] =
      `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

    return fetch(url, { method, headers, body });
  }

  private getSigningKey(
    secret: string,
    date: string,
    region: string,
    service: string,
  ): Buffer {
    const kDate = createHmac("sha256", `AWS4${secret}`).update(date).digest();
    const kRegion = createHmac("sha256", kDate).update(region).digest();
    const kService = createHmac("sha256", kRegion).update(service).digest();
    return createHmac("sha256", kService).update("aws4_request").digest();
  }

  private extractXml(xml: string, tag: string): string {
    const m = xml.match(new RegExp(`<${tag}>([^<]+)</${tag}>`));
    return m?.[1] ?? "";
  }

  private toDateStr(d: Date): string {
    return d.toISOString().split("T")[0];
  }

  private categorizeService(service: string): string {
    if (service.includes("EC2")) return "compute";
    if (service.includes("S3")) return "storage";
    if (service.includes("RDS") || service.includes("DynamoDB"))
      return "database";
    if (service.includes("Lambda")) return "serverless";
    if (service.includes("CloudFront") || service.includes("Route 53"))
      return "network";
    return "other";
  }
}
