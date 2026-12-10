import { Injectable, Logger } from "@nestjs/common";
import { createHmac, createHash } from "crypto";
import { assertCloudRegion } from "@/shared/ssrf-guard";
import type {
  ICloudCostAdapter,
  AdapterCostLineItem,
} from "./ICloudCostAdapter";

@Injectable()
export class HuaweiCostAdapter implements ICloudCostAdapter {
  private readonly logger = new Logger(HuaweiCostAdapter.name);

  getProviderName(): string {
    return "huawei";
  }

  async testConnection(
    credentials: Record<string, any>,
  ): Promise<{ success: boolean; message?: string }> {
    try {
      const now = new Date();
      const from = new Date(now.getFullYear(), now.getMonth(), 1);
      await this.callBssApi(
        credentials,
        "/v2/costs/cost-analysed-bills/query",
        {
          bill_cycle: `${from.getFullYear()}-${String(from.getMonth() + 1).padStart(2, "0")}`,
          limit: 1,
          offset: 0,
        },
      );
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
      const billingCycle = `${dateRange.from.getFullYear()}-${String(dateRange.from.getMonth() + 1).padStart(2, "0")}`;
      const data = await this.callBssApi(
        account.credentials,
        "/v2/costs/cost-analysed-bills/query",
        {
          bill_cycle: billingCycle,
          limit: 100,
          offset: 0,
        },
      );

      return (data.analysed_bills ?? []).map((item: any) => ({
        timestamp: new Date(billingCycle + "-01"),
        cloudAccountId: account.id,
        provider: "huawei",
        serviceName: item.cloud_service_type ?? "unknown",
        serviceCategory: "other",
        region: item.region_code ?? account.credentials.regionId ?? "global",
        resourceId: item.resource_id ?? "",
        usageAmount: Number(item.usage_amount ?? 0),
        usageUnit: item.usage_measure_unit ?? "count",
        costAmount: Number(item.amount ?? 0),
        costCurrency: item.currency ?? "CNY",
        costUsd: Number(item.amount ?? 0) * 0.14,
        pricingModel: "on-demand" as const,
        allocationTags: {},
      }));
    } catch (err: any) {
      this.logger.error(
        `Huawei fetchCostData failed for account ${account.id}: ${err.message}`,
      );
      return [];
    }
  }

  private async callBssApi(
    credentials: Record<string, any>,
    path: string,
    body: Record<string, any>,
  ): Promise<any> {
    const { accessKey, secretKey, regionId, domainId } = credentials;
    const region = assertCloudRegion(regionId, "cn-north-4");
    const host = `bss.${region}.myhuaweicloud.com`;
    const url = `https://${host}${path}`;
    const bodyStr = JSON.stringify(body);
    const now = new Date();
    const dateStamp = now
      .toISOString()
      .replace(/[:-]/g, "")
      .replace(/\.\d{3}Z$/, "Z");

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "X-Sdk-Date": dateStamp,
      Host: host,
    };

    const signedHeaders = Object.keys(headers)
      .map((k) => k.toLowerCase())
      .sort()
      .join(";");
    const canonicalHeaders =
      Object.keys(headers)
        .map((k) => `${k.toLowerCase()}:${headers[k]}`)
        .sort()
        .join("\n") + "\n";
    const hashedBody = createHash("sha256").update(bodyStr).digest("hex");
    const canonicalRequest = [
      "POST",
      path,
      "",
      canonicalHeaders,
      signedHeaders,
      hashedBody,
    ].join("\n");
    const credentialScope = `${dateStamp.slice(0, 8)}/${region}/bss/sdk_request`;
    const strToSign = [
      "SDK-HMAC-SHA256",
      dateStamp,
      credentialScope,
      createHash("sha256").update(canonicalRequest).digest("hex"),
    ].join("\n");

    const signingKey = createHmac("sha256", secretKey)
      .update(strToSign)
      .digest("hex");
    const authHeader = `SDK-HMAC-SHA256 Access=${accessKey}, SignedHeaders=${signedHeaders}, Signature=${signingKey}`;
    headers["Authorization"] = authHeader;

    const resp = await fetch(url, { method: "POST", headers, body: bodyStr });
    return resp.json();
  }
}
