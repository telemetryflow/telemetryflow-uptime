import { Injectable, Logger } from "@nestjs/common";
import { createHmac, randomBytes } from "crypto";
import type {
  ICloudCostAdapter,
  AdapterCostLineItem,
} from "./ICloudCostAdapter";

@Injectable()
export class AlibabaCostAdapter implements ICloudCostAdapter {
  private readonly logger = new Logger(AlibabaCostAdapter.name);

  getProviderName(): string {
    return "alibaba";
  }

  async testConnection(
    credentials: Record<string, any>,
  ): Promise<{ success: boolean; message?: string }> {
    try {
      const date = new Date();
      await this.callBssApi(credentials, "QueryUserOmsData", {
        ProductCode: "ecs",
        StartTime: this.toAlibabaDate(date),
        EndTime: this.toAlibabaDate(date),
        PageNum: "1",
        PageSize: "1",
      });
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
      const data = await this.callBssApi(account.credentials, "QueryBill", {
        BillingCycle: billingCycle,
        PageNum: "1",
        PageSize: "100",
      });

      const items = data.Data?.Items?.Item ?? [];
      return items.map((item: any) => ({
        timestamp: new Date(billingCycle + "-01"),
        cloudAccountId: account.id,
        provider: "alibaba",
        serviceName: item.ProductName ?? item.ProductCode ?? "unknown",
        serviceCategory: "other",
        region: item.Region ?? account.credentials.regionId ?? "global",
        resourceId: item.InstanceID ?? "",
        usageAmount: Number(item.Usage ?? 0),
        usageUnit: "count",
        costAmount: Number(item.PretaxAmount ?? 0),
        costCurrency: item.Currency ?? "CNY",
        costUsd: Number(item.InvoiceDiscount ?? item.PretaxAmount ?? 0) * 0.14,
        pricingModel: (item.PricingLevel === "Subscription"
          ? "reserved"
          : "on-demand") as any,
        allocationTags: {},
      }));
    } catch (err: any) {
      this.logger.error(
        `Alibaba fetchCostData failed for account ${account.id}: ${err.message}`,
      );
      return [];
    }
  }

  private async callBssApi(
    credentials: Record<string, any>,
    action: string,
    params: Record<string, string>,
  ): Promise<any> {
    const { accessKeyId, accessKeySecret, regionId } = credentials;
    const endpoint = `https://business.aliyuncs.com`;

    const baseParams: Record<string, string> = {
      Action: action,
      Format: "JSON",
      Version: "2017-12-14",
      AccessKeyId: accessKeyId,
      SignatureMethod: "HMAC-SHA1",
      Timestamp: new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
      SignatureVersion: "1.0",
      SignatureNonce: randomBytes(16).toString("hex"),
      RegionId: regionId ?? "cn-hangzhou",
      ...params,
    };

    const sorted = Object.keys(baseParams)
      .sort()
      .map(
        (k) => `${encodeURIComponent(k)}=${encodeURIComponent(baseParams[k])}`,
      )
      .join("&");
    const strToSign = `GET&${encodeURIComponent("/")}&${encodeURIComponent(sorted)}`;
    const signature = createHmac("sha1", `${accessKeySecret}&`)
      .update(strToSign)
      .digest("base64");

    const url = `${endpoint}/?${sorted}&Signature=${encodeURIComponent(signature)}`;
    const resp = await fetch(url);
    const json = (await resp.json()) as any;
    if (json.Code && json.Code !== "200")
      throw new Error(json.Message ?? json.Code);
    return json;
  }

  private toAlibabaDate(d: Date): string {
    return d.toISOString().split("T")[0] + "T00:00:00Z";
  }
}
