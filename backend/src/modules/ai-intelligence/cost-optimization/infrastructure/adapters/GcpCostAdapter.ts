import { Injectable, Logger } from "@nestjs/common";
import type {
  ICloudCostAdapter,
  AdapterCostLineItem,
} from "./ICloudCostAdapter";

@Injectable()
export class GcpCostAdapter implements ICloudCostAdapter {
  private readonly logger = new Logger(GcpCostAdapter.name);

  getProviderName(): string {
    return "gcp";
  }

  async testConnection(
    credentials: Record<string, any>,
  ): Promise<{ success: boolean; message?: string }> {
    try {
      const token = await this.getAccessToken(credentials);
      const projectId = credentials.projectId;
      const resp = await fetch(
        `https://bigquery.googleapis.com/bigquery/v2/projects/${projectId}/datasets`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      if (!resp.ok) throw new Error(`BigQuery API returned ${resp.status}`);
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
      const token = await this.getAccessToken(account.credentials);
      const projectId = account.credentials.projectId;
      const dataset = account.credentials.billingDatasetId ?? "billing_export";

      const query = `
        SELECT
          DATE(usage_start_time) AS day,
          service.description AS service_name,
          location.region AS region,
          SUM(cost) AS cost_usd,
          SUM(usage.amount) AS usage_amount,
          usage.unit AS usage_unit
        FROM \`${projectId}.${dataset}.gcp_billing_export_v1_*\`
        WHERE DATE(usage_start_time) BETWEEN '${this.toDateStr(dateRange.from)}' AND '${this.toDateStr(dateRange.to)}'
        GROUP BY day, service_name, region, usage_unit
      `;

      const resp = await fetch(
        `https://bigquery.googleapis.com/bigquery/v2/projects/${projectId}/queries`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            query,
            useLegacySql: false,
            timeoutMs: 30000,
          }),
        },
      );

      const data = (await resp.json()) as any;
      const schema: string[] = (data.schema?.fields ?? []).map(
        (f: any) => f.name,
      );
      const rows: any[] = data.rows ?? [];

      return rows.map((row: any) => {
        const values: Record<string, string> = {};
        (row.f as any[]).forEach((cell, i) => {
          values[schema[i]] = cell.v;
        });
        return {
          timestamp: new Date(values.day ?? dateRange.from),
          cloudAccountId: account.id,
          provider: "gcp",
          serviceName: values.service_name ?? "unknown",
          serviceCategory: this.categorizeService(values.service_name ?? ""),
          region: values.region ?? "global",
          resourceId: "",
          usageAmount: Number(values.usage_amount ?? 0),
          usageUnit: values.usage_unit ?? "count",
          costAmount: Number(values.cost_usd ?? 0),
          costCurrency: "USD",
          costUsd: Number(values.cost_usd ?? 0),
          pricingModel: "on-demand" as const,
          allocationTags: {},
        };
      });
    } catch (err: any) {
      this.logger.error(
        `GCP fetchCostData failed for account ${account.id}: ${err.message}`,
      );
      return [];
    }
  }

  private async getAccessToken(
    credentials: Record<string, any>,
  ): Promise<string> {
    const serviceAccount = JSON.parse(credentials.serviceAccountJson ?? "{}");
    const now = Math.floor(Date.now() / 1000);
    const header = Buffer.from(
      JSON.stringify({ alg: "RS256", typ: "JWT" }),
    ).toString("base64url");
    const payload = Buffer.from(
      JSON.stringify({
        iss: serviceAccount.client_email,
        sub: serviceAccount.client_email,
        aud: "https://oauth2.googleapis.com/token",
        iat: now,
        exp: now + 3600,
        scope: "https://www.googleapis.com/auth/bigquery.readonly",
      }),
    ).toString("base64url");

    const { createSign } = await import("crypto");
    const sign = createSign("RSA-SHA256");
    sign.write(`${header}.${payload}`);
    sign.end();
    const sig = sign.sign(serviceAccount.private_key, "base64url");
    const jwt = `${header}.${payload}.${sig}`;

    const resp = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion: jwt,
      }).toString(),
    });
    const token = (await resp.json()) as any;
    return token.access_token;
  }

  private toDateStr(d: Date): string {
    return d.toISOString().split("T")[0];
  }

  private categorizeService(service: string): string {
    const s = service.toLowerCase();
    if (s.includes("compute")) return "compute";
    if (s.includes("storage") || s.includes("gcs")) return "storage";
    if (s.includes("sql") || s.includes("spanner") || s.includes("bigtable"))
      return "database";
    if (s.includes("run") || s.includes("functions")) return "serverless";
    if (s.includes("network") || s.includes("cdn") || s.includes("dns"))
      return "network";
    return "other";
  }
}
