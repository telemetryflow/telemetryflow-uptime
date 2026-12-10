import { BaseClickHouseSeed } from "@/database/shared/BaseClickHouseSeed";

const ORG_ID = "a0000000-0000-0000-0000-000000000001";
const WORKSPACE_ID = "a0000000-0000-0000-0000-000000000002";
const TENANT_ID = "a0000000-0000-0000-0000-000000000003";
const INSTANCE_ID = "a0000000-0000-0000-0000-000000000010";

const TABLES = ["Users", "Orders", "Products", "Sessions", "Analytics"];
const REGIONS: Record<string, string> = {
  Users: "us-east-1",
  Orders: "us-east-1",
  Products: "us-east-1",
  Sessions: "us-east-1",
  Analytics: "eu-west-1",
};

const METRIC_NAMES = [
  "db.dynamodb.consumed_read_capacity_units",
  "db.dynamodb.consumed_write_capacity_units",
  "db.dynamodb.provisioned_read_capacity_units",
  "db.dynamodb.provisioned_write_capacity_units",
  "db.dynamodb.read_throttle_events",
  "db.dynamodb.write_throttle_events",
  "db.dynamodb.system_errors",
  "db.dynamodb.user_errors",
  "db.dynamodb.successful_request_latency",
  "db.dynamodb.returned_item_count",
];

function generateMetricValue(metricName: string, hour: number): number {
  // Simulate daily traffic cycle: peak at 10am-2pm, low at 2am-6am
  const hourFactor = Math.sin(((hour - 6) * Math.PI) / 12) * 0.5 + 0.5;

  if (metricName.includes("consumed_read"))
    return Math.round(50 + hourFactor * 200 + Math.random() * 30);
  if (metricName.includes("consumed_write"))
    return Math.round(20 + hourFactor * 80 + Math.random() * 15);
  if (metricName.includes("provisioned_read")) return 300;
  if (metricName.includes("provisioned_write")) return 100;
  if (metricName.includes("throttle")) {
    const base = Math.random();
    return base > 0.85 ? Math.round(base * 50) : 0;
  }
  if (metricName.includes("error"))
    return Math.random() > 0.95 ? Math.round(Math.random() * 5) : 0;
  if (metricName.includes("latency"))
    return Math.round(5 + Math.random() * 20 + hourFactor * 10);
  if (metricName.includes("item_count"))
    return Math.round(100 + hourFactor * 500);
  return Math.round(Math.random() * 100);
}

export class DynamoDBClickHouseMetricsSeed extends BaseClickHouseSeed {
  name = "DynamoDBMetricsSeed";
  moduleName = "monitoring-db-aws-dynamodb";
  order = 1;
  async run(chClient: any, database: string): Promise<void> {
    this.log("Seeding DynamoDB metrics...");
    const now = new Date();
    const rows: any[] = [];

    const toChTs = (d: Date) => d.toISOString();

    // Generate 7 days of hourly data
    for (let day = 6; day >= 0; day--) {
      for (let hour = 0; hour < 24; hour++) {
        const timestamp = new Date(
          now.getTime() - day * 86400000 - (23 - hour) * 3600000,
        );
        const tsStr = toChTs(timestamp);

        for (const tableName of TABLES) {
          for (const metricName of METRIC_NAMES) {
            rows.push({
              timestamp: tsStr,
              tenant_id: TENANT_ID,
              organization_id: ORG_ID,
              workspace_id: WORKSPACE_ID,
              instance_id: INSTANCE_ID,
              region: REGIONS[tableName],
              table_name: tableName,
              index_name: "",
              metric_name: metricName,
              metric_value: generateMetricValue(metricName, hour),
              metric_stat: "sum",
              dimensions: {},
              collected_at: tsStr,
              inserted_at: tsStr,
            });
          }
        }
      }
    }

    // Insert in batches of 5000
    const BATCH_SIZE = 5000;
    for (let i = 0; i < rows.length; i += BATCH_SIZE) {
      const batch = rows.slice(i, i + BATCH_SIZE);
      await chClient.insert({
        table: `${database}.db_dynamodb_metrics`,
        values: batch,
        format: "JSONEachRow",
      });
    }

    this.log(`Seeded ${rows.length} metric points across ${TABLES.length} tables`);

    // Seed contributor insights
    const insightRows: any[] = [];
    for (const tableName of ["Users", "Orders", "Analytics"]) {
      const nowTs = toChTs(now);
      // Top accessed keys
      for (let i = 0; i < 10; i++) {
        insightRows.push({
          timestamp: nowTs,
          tenant_id: TENANT_ID,
          organization_id: ORG_ID,
          workspace_id: WORKSPACE_ID,
          instance_id: INSTANCE_ID,
          table_name: tableName,
          region: REGIONS[tableName],
          insight_type: "ACCESSED",
          partition_key: `user#${1000 + i}`,
          sort_key: "",
          request_count: Math.round(10000 - i * 800 + Math.random() * 200),
          percentage: Math.round((15 - i * 1.2) * 100) / 100,
          collected_at: nowTs,
        });
      }
      // Top throttled keys
      for (let i = 0; i < 5; i++) {
        insightRows.push({
          timestamp: nowTs,
          tenant_id: TENANT_ID,
          organization_id: ORG_ID,
          workspace_id: WORKSPACE_ID,
          instance_id: INSTANCE_ID,
          table_name: tableName,
          region: REGIONS[tableName],
          insight_type: "THROTTLED",
          partition_key: `user#${5000 + i}`,
          sort_key: "",
          request_count: Math.round(2000 - i * 300 + Math.random() * 100),
          percentage: Math.round((25 - i * 4) * 100) / 100,
          collected_at: nowTs,
        });
      }
    }

    if (insightRows.length > 0) {
      await chClient.insert({
        table: `${database}.db_dynamodb_contributor_insights`,
        values: insightRows,
        format: "JSONEachRow",
      });
      this.log(`Seeded ${insightRows.length} contributor insight records`);
    }
  }
}
