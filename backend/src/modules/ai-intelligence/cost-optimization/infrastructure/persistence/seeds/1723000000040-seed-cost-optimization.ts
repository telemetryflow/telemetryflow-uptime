import { randomUUID } from "crypto";
import { DataSource } from "typeorm";
import { BaseSeed } from "../../../../../../database/shared/BaseSeed";
import { CloudAccountEntity } from "../../entities/CloudAccount.entity";
import { CostBudgetEntity } from "../../entities/CostBudget.entity";
import { CostRecommendationEntity } from "../../entities/CostRecommendation.entity";

export class SeedCostOptimization extends BaseSeed {
  name = "SeedCostOptimization";
  moduleName = "cost-optimization";
  order = 1723000000040;
  dependencies = ["DefaultUsersSeed", "OrganizationsSeed"];

  async run(dataSource: DataSource): Promise<void> {
    const org = await this.findRecord<{ organization_id: string }>(
      dataSource,
      "organizations",
      { code: "TELEMETRIDATA" },
    );
    if (!org) {
      this.logError(
        "Default organization (TELEMETRIDATA) not found. Run OrganizationsSeed first.",
      );
      return;
    }
    const organizationId = org.organization_id;

    await this.seedCloudAccounts(dataSource, organizationId);
    await this.seedCostBudgets(dataSource, organizationId);
    await this.seedCostRecommendations(dataSource, organizationId);
  }

  private async seedCloudAccounts(
    dataSource: DataSource,
    organizationId: string,
  ): Promise<void> {
    const repo = dataSource.getRepository(CloudAccountEntity);
    this.log("Seeding cloud accounts...");

    const accounts: Partial<CloudAccountEntity>[] = [
      {
        id: randomUUID(),
        organizationId,
        name: "AWS Production",
        provider: "aws",
        accountIdentifier: "123456789012",
        credentials: {
          roleArn: "arn:aws:iam::123456789012:role/TelemetryFlowCostReader",
          externalId: "tf-cost-reader-ext-001",
          region: "us-east-1",
        },
        syncConfig: { granularity: "DAILY", includeLinkedAccounts: true },
        status: "active",
        isEnabled: true,
        consecutiveSyncFailures: 0,
      },
      {
        id: randomUUID(),
        organizationId,
        name: "GCP Main Project",
        provider: "gcp",
        accountIdentifier: "my-project-id",
        credentials: {
          projectId: "my-project-id",
          billingDatasetId: "billing_export",
          serviceAccountJson: JSON.stringify({ type: "service_account" }),
        },
        syncConfig: {},
        status: "active",
        isEnabled: true,
        consecutiveSyncFailures: 0,
      },
      {
        id: randomUUID(),
        organizationId,
        name: "Azure Subscription",
        provider: "azure",
        accountIdentifier: "sub-xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx",
        credentials: {
          subscriptionId: "sub-xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx",
          tenantId: "tenant-xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx",
          clientId: "app-client-id",
          clientSecret: "encrypted:azure-client-secret-placeholder",
        },
        syncConfig: {},
        status: "active",
        isEnabled: true,
        consecutiveSyncFailures: 0,
      },
      {
        id: randomUUID(),
        organizationId,
        name: "Alibaba Cloud",
        provider: "alibaba",
        accountIdentifier: "alibaba-account-001",
        credentials: {
          accessKeyId: "LTAI5t-placeholder",
          accessKeySecret: "encrypted:alibaba-secret-placeholder",
          region: "cn-hangzhou",
        },
        syncConfig: {},
        status: "pending",
        isEnabled: true,
        consecutiveSyncFailures: 0,
      },
      {
        id: randomUUID(),
        organizationId,
        name: "Huawei Cloud",
        provider: "huawei",
        accountIdentifier: "huawei-domain-001",
        credentials: {
          accessKey: "AKIAHU-placeholder",
          secretKey: "encrypted:huawei-secret-placeholder",
          regionId: "cn-north-4",
          domainId: "huawei-domain-001",
        },
        syncConfig: {},
        status: "pending",
        isEnabled: false,
        consecutiveSyncFailures: 0,
      },
      {
        id: randomUUID(),
        organizationId,
        name: "DigitalOcean",
        provider: "digitalocean",
        accountIdentifier: "do-team-001",
        credentials: {
          apiToken: "encrypted:do-api-token-placeholder",
        },
        syncConfig: {},
        status: "active",
        isEnabled: true,
        consecutiveSyncFailures: 0,
      },
    ];

    for (const acct of accounts) {
      const exists = await repo.findOne({
        where: { organizationId, name: acct.name },
      });
      if (!exists) {
        await repo.save(repo.create(acct));
        this.log(`  Created cloud account: ${acct.name}`);
      } else {
        this.log(`  Skipping existing account: ${acct.name}`);
      }
    }
  }

  private async seedCostBudgets(
    dataSource: DataSource,
    organizationId: string,
  ): Promise<void> {
    const repo = dataSource.getRepository(CostBudgetEntity);
    this.log("Seeding cost budgets...");

    const budgets: Partial<CostBudgetEntity>[] = [
      {
        id: randomUUID(),
        organizationId,
        name: "Monthly AWS Budget",
        amount: 5000,
        currency: "USD",
        period: "monthly",
        scope: { providers: ["aws"] },
        thresholds: [
          { level: "warning", percentage: 80 },
          { level: "critical", percentage: 100 },
        ],
        status: "ok",
        currentSpend: 0,
        isEnabled: true,
      },
      {
        id: randomUUID(),
        organizationId,
        name: "Quarterly Total Cloud",
        amount: 20000,
        currency: "USD",
        period: "quarterly",
        scope: {},
        thresholds: [
          { level: "warning", percentage: 75 },
          { level: "critical", percentage: 95 },
        ],
        status: "ok",
        currentSpend: 0,
        isEnabled: true,
      },
      {
        id: randomUUID(),
        organizationId,
        name: "Annual Infrastructure Budget",
        amount: 60000,
        currency: "USD",
        period: "annual",
        scope: {},
        thresholds: [
          { level: "warning", percentage: 80 },
          { level: "critical", percentage: 100 },
        ],
        status: "ok",
        currentSpend: 0,
        isEnabled: true,
      },
    ];

    for (const budget of budgets) {
      const exists = await repo.findOne({
        where: { organizationId, name: budget.name },
      });
      if (!exists) {
        await repo.save(repo.create(budget));
        this.log(`  Created budget: ${budget.name}`);
      } else {
        this.log(`  Skipping existing budget: ${budget.name}`);
      }
    }
  }

  private async seedCostRecommendations(
    dataSource: DataSource,
    organizationId: string,
  ): Promise<void> {
    const repo = dataSource.getRepository(CostRecommendationEntity);
    this.log("Seeding cost recommendations...");

    const recommendations: Partial<CostRecommendationEntity>[] = [
      {
        id: randomUUID(),
        organizationId,
        category: "rightsizing",
        title: "Downsize over-provisioned EC2 instances",
        description:
          "Several EC2 instances show CPU utilization below 10% over the past 30 days. Downsizing from m5.xlarge to m5.large can reduce compute costs by ~50% for these resources.",
        estimatedMonthlySavings: 420,
        confidenceScore: 0.87,
        provider: "aws",
        affectedResources: [
          { resourceId: "i-0abc1234", instanceType: "m5.xlarge", region: "us-east-1" },
        ],
        status: "open",
      },
      {
        id: randomUUID(),
        organizationId,
        category: "commitment",
        title: "Purchase Reserved Instances for baseline workloads",
        description:
          "Baseline EC2 usage is consistent. Purchasing 1-year reserved instances for these workloads provides up to 40% discount over on-demand pricing.",
        estimatedMonthlySavings: 850,
        confidenceScore: 0.92,
        provider: "aws",
        affectedResources: [],
        status: "open",
      },
      {
        id: randomUUID(),
        organizationId,
        category: "waste",
        title: "Remove unattached EBS volumes",
        description:
          "12 EBS volumes are unattached and have been idle for more than 14 days. Deleting these volumes will eliminate unnecessary storage costs.",
        estimatedMonthlySavings: 95,
        confidenceScore: 0.95,
        provider: "aws",
        affectedResources: [],
        status: "accepted",
      },
      {
        id: randomUUID(),
        organizationId,
        category: "storage",
        title: "Enable GCS lifecycle rules for infrequently accessed data",
        description:
          "Objects in production-backups bucket older than 90 days can be transitioned to Nearline storage, reducing cost by ~65% for cold data.",
        estimatedMonthlySavings: 180,
        confidenceScore: 0.83,
        provider: "gcp",
        affectedResources: [
          { bucket: "production-backups", sizeGb: 2400 },
        ],
        status: "open",
      },
      {
        id: randomUUID(),
        organizationId,
        category: "scheduling",
        title: "Shut down non-production resources overnight",
        description:
          "Dev and staging environments are running 24/7. Implementing an auto-shutdown schedule (18:00–08:00 weekdays, full weekend) reduces runtime by ~65%.",
        estimatedMonthlySavings: 310,
        confidenceScore: 0.88,
        provider: undefined,
        affectedResources: [],
        status: "open",
      },
    ];

    for (const rec of recommendations) {
      const exists = await repo.findOne({
        where: { organizationId, title: rec.title },
      });
      if (!exists) {
        await repo.save(repo.create(rec));
        this.log(`  Created recommendation: ${rec.title}`);
      } else {
        this.log(`  Skipping existing recommendation: ${rec.title}`);
      }
    }
  }
}
