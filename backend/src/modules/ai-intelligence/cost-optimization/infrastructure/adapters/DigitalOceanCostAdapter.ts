import { Injectable, Logger } from "@nestjs/common";
import type {
  ICloudCostAdapter,
  AdapterCostLineItem,
} from "./ICloudCostAdapter";

@Injectable()
export class DigitalOceanCostAdapter implements ICloudCostAdapter {
  private readonly logger = new Logger(DigitalOceanCostAdapter.name);

  getProviderName(): string {
    return "digitalocean";
  }

  async testConnection(
    credentials: Record<string, any>,
  ): Promise<{ success: boolean; message?: string }> {
    try {
      const resp = await this.doGet(credentials.apiToken, "/v2/account");
      if (!resp.account) throw new Error("Invalid response");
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
      const balance = await this.doGet(
        account.credentials.apiToken,
        "/v2/customers/my/balance",
      );
      const invoices = await this.doGet(
        account.credentials.apiToken,
        "/v2/customers/my/invoices",
      );

      const items: AdapterCostLineItem[] = [];

      if (balance) {
        const monthUsage = Number(balance.month_to_date_usage ?? 0);
        if (monthUsage > 0) {
          items.push({
            timestamp: new Date(),
            cloudAccountId: account.id,
            provider: "digitalocean",
            serviceName: "DigitalOcean Services",
            serviceCategory: "compute",
            region: "global",
            resourceId: "",
            usageAmount: 1,
            usageUnit: "month",
            costAmount: monthUsage,
            costCurrency: "USD",
            costUsd: monthUsage,
            pricingModel: "on-demand",
            allocationTags: {},
          });
        }
      }

      for (const invoice of (invoices?.invoices ?? []).slice(0, 3)) {
        const invoiceDate = new Date(invoice.invoice_period ?? dateRange.from);
        if (invoiceDate >= dateRange.from && invoiceDate <= dateRange.to) {
          const detail = await this.doGet(
            account.credentials.apiToken,
            `/v2/customers/my/invoices/${invoice.invoice_uuid}/csv`,
          );
          if (detail) {
            const amount = Number(invoice.amount ?? 0);
            items.push({
              timestamp: invoiceDate,
              cloudAccountId: account.id,
              provider: "digitalocean",
              serviceName: invoice.invoice_period ?? "Services",
              serviceCategory: "compute",
              region: "global",
              resourceId: invoice.invoice_uuid ?? "",
              usageAmount: 1,
              usageUnit: "invoice",
              costAmount: amount,
              costCurrency: "USD",
              costUsd: amount,
              pricingModel: "on-demand",
              allocationTags: {},
            });
          }
        }
      }

      return items;
    } catch (err: any) {
      this.logger.error(
        `DigitalOcean fetchCostData failed for account ${account.id}: ${err.message}`,
      );
      return [];
    }
  }

  private async doGet(apiToken: string, path: string): Promise<any> {
    const resp = await fetch(`https://api.digitalocean.com${path}`, {
      headers: {
        Authorization: `Bearer ${apiToken}`,
        "Content-Type": "application/json",
      },
    });
    return resp.json();
  }
}
