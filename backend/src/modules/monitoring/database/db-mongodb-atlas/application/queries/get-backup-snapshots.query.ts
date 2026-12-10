/**
 * GetBackupSnapshots Query
 *
 * Retrieves backup snapshots from the MongoDB Atlas Admin API
 * for a specific cluster.
 */

export class GetBackupSnapshotsQuery {
  constructor(
    public readonly connectionId: string,
    public readonly clusterName: string,
    public readonly orgId: string,
    public readonly page?: number,
    public readonly limit?: number,
  ) {}
}
