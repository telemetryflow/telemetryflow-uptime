import { CreateK8sMetricsTable1711000000015 } from "./1711000000015-CreateK8sMetricsTable";
import { CreateK8sMetricsViews1711000000016 } from "./1711000000016-CreateK8sMetricsViews";
import { AddK8sMetricsIntervalViews1711000000017 } from "./1711000000017-AddK8sMetricsIntervalViews";
import { FixK8sMetricsUuidColumns1711000000018 } from "./1711000000018-FixK8sMetricsUuidColumns";
import { AddK8s1mNodeView1711000000019 } from "./1711000000019-AddK8s1mNodeView";
import { CreateK8sPodLogsTable1711000000023 } from "./1711000000023-CreateK8sPodLogsTable";
import { CreatePrometheusMetricsTable1711000000024 } from "./1711000000024-CreatePrometheusMetricsTable";
import { MigrateK8sMetricsToReplacingMergeTree1711000000025 } from "./1711000000025-MigrateK8sMetricsToReplacingMergeTree";
import { MigratePrometheusMetricsToReplacingMergeTree1711000000026 } from "./1711000000026-MigratePrometheusMetricsToReplacingMergeTree";
import { CreateK8sEventsTable1711000000027 } from "./1711000000027-CreateK8sEventsTable";
import { CreateK8sNodeLogsTable1711000000028 } from "./1711000000028-CreateK8sNodeLogsTable";
import { AddLabelsToK8sMetricViews1711000000029 } from "./1711000000029-AddLabelsToK8sMetricViews";
import { AddSumStateToK8sMetricViews1711000000030 } from "./1711000000030-AddSumStateToK8sMetricViews";
import { AddK8sEventsFingerprint1711000000031 } from "./1711000000031-AddK8sEventsFingerprint";

export const KubernetesClickHouseMigrations = [
  CreateK8sMetricsTable1711000000015,
  CreateK8sMetricsViews1711000000016,
  AddK8sMetricsIntervalViews1711000000017,
  FixK8sMetricsUuidColumns1711000000018,
  AddK8s1mNodeView1711000000019,
  CreateK8sPodLogsTable1711000000023,
  CreatePrometheusMetricsTable1711000000024,
  MigrateK8sMetricsToReplacingMergeTree1711000000025,
  MigratePrometheusMetricsToReplacingMergeTree1711000000026,
  CreateK8sEventsTable1711000000027,
  CreateK8sNodeLogsTable1711000000028,
  AddLabelsToK8sMetricViews1711000000029,
  AddSumStateToK8sMetricViews1711000000030,
  AddK8sEventsFingerprint1711000000031,
];

export const KubernetesClickHouseMigrationConfig = {
  moduleName: "monitoring-kubernetes",
  database: "clickhouse" as const,
  migrations: KubernetesClickHouseMigrations,
};

export { CreateK8sMetricsTable1711000000015 };
export { CreateK8sMetricsViews1711000000016 };
export { AddK8sMetricsIntervalViews1711000000017 };
export { FixK8sMetricsUuidColumns1711000000018 };
export { AddK8s1mNodeView1711000000019 };
export { CreateK8sPodLogsTable1711000000023 };
export { CreatePrometheusMetricsTable1711000000024 };
export { MigrateK8sMetricsToReplacingMergeTree1711000000025 };
export { MigratePrometheusMetricsToReplacingMergeTree1711000000026 };
export { CreateK8sEventsTable1711000000027 };
export { CreateK8sNodeLogsTable1711000000028 };
export { AddLabelsToK8sMetricViews1711000000029 };
export { AddSumStateToK8sMetricViews1711000000030 };
export { AddK8sEventsFingerprint1711000000031 };
