/**
 * SyncAtlasClusters Command
 *
 * Fetches the list of clusters from the MongoDB Atlas Admin API,
 * diffs with stored clusters, and adds/updates/removes as needed.
 */

export class SyncAtlasClustersCommand {
  constructor(
    public readonly connectionId: string,
    public readonly orgId: string,
  ) {}
}

export interface SyncAtlasClustersResult {
  added: number;
  updated: number;
  removed: number;
  totalClusters: number;
  clusters: Array<{
    clusterName: string;
    action: "added" | "updated" | "removed" | "unchanged";
  }>;
}
