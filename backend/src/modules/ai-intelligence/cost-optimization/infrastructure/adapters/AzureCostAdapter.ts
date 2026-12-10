import { Injectable, Logger } from "@nestjs/common";
import type {
  ICloudCostAdapter,
  AdapterCostLineItem,
} from "./ICloudCostAdapter";

@Injectable()
export class AzureCostAdapter implements ICloudCostAdapter {
  private readonly logger = new Logger(AzureCostAdapter.name);

  getProviderName(): string {
    return "azure";
  }

  async testConnection(
    credentials: Record<string, any>,
  ): Promise<{ success: boolean; message?: string }> {
    try {
      await this.getToken(credentials);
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
      const token = await this.getToken(account.credentials);
      const { subscriptionId } = account.credentials;
      const url = `https://management.azure.com/subscriptions/${subscriptionId}/providers/Microsoft.CostManagement/query?api-version=2023-03-01`;

      const body = {
        type: "Usage",
        timeframe: "Custom",
        timePeriod: {
          from: this.toDateStr(dateRange.from),
          to: this.toDateStr(dateRange.to),
        },
        dataset: {
          granularity: "Daily",
          aggregation: {
            totalCost: { name: "Cost", function: "Sum" },
            totalUsage: { name: "UsageQuantity", function: "Sum" },
          },
          grouping: [
            { type: "Dimension", name: "ServiceName" },
            { type: "Dimension", name: "ResourceLocation" },
          ],
        },
      };

      const resp = await fetch(url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });
      const data = (await resp.json()) as any;

      const cols: string[] =
        data.properties?.columns?.map((c: any) => c.name) ?? [];
      return (data.properties?.rows ?? []).map((row: any[]) => {
        const r: Record<string, any> = {};
        cols.forEach((c, i) => (r[c] = row[i]));
        const cost = Number(r["Cost"] ?? r["totalCost"] ?? 0);
        return {
          timestamp: new Date(String(r["UsageDate"] ?? dateRange.from)),
          cloudAccountId: account.id,
          provider: "azure",
          serviceName: r["ServiceName"] ?? "unknown",
          serviceCategory: this.categorizeService(r["ServiceName"] ?? ""),
          region: r["ResourceLocation"] ?? "global",
          resourceId: "",
          usageAmount: Number(r["UsageQuantity"] ?? 0),
          usageUnit: "count",
          costAmount: cost,
          costCurrency: "USD",
          costUsd: cost,
          pricingModel: "on-demand" as const,
          allocationTags: {},
        } as AdapterCostLineItem;
      });
    } catch (err: any) {
      this.logger.error(
        `Azure fetchCostData failed for account ${account.id}: ${err.message}`,
      );
      return [];
    }
  }

  private async getToken(credentials: Record<string, any>): Promise<string> {
    const { tenantId, clientId, clientSecret } = credentials;
    const url = `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`;
    const params = new URLSearchParams({
      grant_type: "client_credentials",
      client_id: clientId,
      client_secret: clientSecret,
      scope: "https://management.azure.com/.default",
    });
    const resp = await fetch(url, { method: "POST", body: params });
    const data = (await resp.json()) as any;
    if (!data.access_token)
      throw new Error(data.error_description ?? "Failed to get Azure token");
    return data.access_token;
  }

  private toDateStr(d: Date): string {
    return d.toISOString().split("T")[0];
  }

  private categorizeService(service: string): string {
    const s = service.toLowerCase();
    if (s.includes("virtual machine") || s.includes("compute"))
      return "compute";
    if (s.includes("storage") || s.includes("blob")) return "storage";
    if (s.includes("sql") || s.includes("cosmos")) return "database";
    if (s.includes("functions") || s.includes("app service"))
      return "serverless";
    return "other";
  }
}
