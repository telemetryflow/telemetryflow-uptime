import { DataSource } from "typeorm";
import { BaseSeed } from "@/database/shared/BaseSeed";

export class MssqlInstanceSeed extends BaseSeed {
  name = "mssql-instances";
  moduleName = "monitoring-db-mssql";
  order = 1;
  dependencies: string[] = [];

  async run(dataSource: DataSource): Promise<void> {
    const DEFAULT_ORG_ID = "a0000000-0000-0000-0000-000000000001";

    const instances = [
      {
        organization_id: DEFAULT_ORG_ID,
        name: "SQL Server Production",
        display_name: "SQL Server Production (Enterprise)",
        host: "mssql-prod.internal",
        port: 1433,
        instance_name: "PROD",
        auth_type: "windows_ntlm",
        username: "TELEMETRYFLOW\\monitoring",
        domain: "TELEMETRYFLOW",
        database_name: "master",
        encrypt: true,
        trust_server_certificate: false,
        edition: "Microsoft SQL Server 2022 Enterprise",
        product_version: "16.0.1000.6",
        engine_edition: 3,
        status: "online",
        last_seen_at: new Date(),
        tags: { environment: "production", critical: "true" },
        collection_interval_seconds: 10,
        query_analytics_enabled: true,
        index_monitoring_enabled: true,
        ag_monitoring_enabled: true,
      },
      {
        organization_id: DEFAULT_ORG_ID,
        name: "SQL Server Dev",
        display_name: "SQL Server Dev (Developer)",
        host: "mssql-dev.internal",
        port: 1433,
        instance_name: null,
        auth_type: "sql_server",
        username: "sa",
        database_name: "master",
        encrypt: true,
        trust_server_certificate: true,
        edition: "Microsoft SQL Server 2019 Developer",
        product_version: "15.0.2000.5",
        engine_edition: 3,
        status: "online",
        last_seen_at: new Date(),
        tags: { environment: "development" },
        collection_interval_seconds: 30,
        query_analytics_enabled: true,
        index_monitoring_enabled: true,
        ag_monitoring_enabled: false,
      },
      {
        organization_id: DEFAULT_ORG_ID,
        name: "Azure SQL Database",
        display_name: "Azure SQL Database (S3)",
        host: "tfo-prod.database.windows.net",
        port: 1433,
        instance_name: null,
        auth_type: "sql_server",
        username: "admin@tfo-prod",
        database_name: "app_db",
        encrypt: true,
        trust_server_certificate: false,
        edition: "Azure SQL Database",
        product_version: "16.0.1000.6",
        engine_edition: 5,
        status: "online",
        last_seen_at: new Date(),
        tags: { environment: "production", cloud: "azure", tier: "S3" },
        collection_interval_seconds: 10,
        query_analytics_enabled: true,
        index_monitoring_enabled: true,
        ag_monitoring_enabled: false,
      },
    ];

    for (const inst of instances) {
      const inserted = await this.insertIfNotExists(
        dataSource,
        "mssql_instances",
        inst,
        "name",
      );
      if (inserted) {
        this.log(`Created instance: ${inst.name}`);
      } else {
        this.logSkip(`Instance already exists: ${inst.name}`);
      }
    }

    this.logSuccess(`Seeded ${instances.length} MSSQL instances`);
  }
}
