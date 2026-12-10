import type { ClickHouseSeed } from "@/database/shared/interfaces";
import { SeedK8sMetrics1725000000010 } from "./1725000000010-seed-k8s-metrics";
import { SeedK8sTopology1725000000020 } from "./1725000000020-seed-k8s-topology";
import { SeedK8sTraffic1725000000030 } from "./1725000000030-seed-k8s-traffic";

export const KubernetesClickHouseSeeds: (new () => ClickHouseSeed)[] = [
  SeedK8sMetrics1725000000010,
  SeedK8sTopology1725000000020,
  SeedK8sTraffic1725000000030,
];
