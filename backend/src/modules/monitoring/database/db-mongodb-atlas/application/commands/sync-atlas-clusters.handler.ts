import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Inject, NotFoundException, Logger } from "@nestjs/common";
import {
  SyncAtlasClustersCommand,
  SyncAtlasClustersResult,
} from "./sync-atlas-clusters.command";
import {
  ATLAS_CONNECTION_REPOSITORY,
  IAtlasConnectionRepository,
} from "../../domain/repositories/atlas-connection.repository.interface";
import {
  ATLAS_CLUSTER_REPOSITORY,
  IAtlasClusterRepository,
} from "../../domain/repositories/atlas-cluster.repository.interface";
import { AtlasClusterEntity } from "../../domain/entities/atlas-cluster.entity";
import { AtlasEncryptionService } from "../../infrastructure/encryption/AtlasEncryptionService";

@CommandHandler(SyncAtlasClustersCommand)
export class SyncAtlasClustersHandler
  implements ICommandHandler<SyncAtlasClustersCommand, SyncAtlasClustersResult>
{
  private readonly logger = new Logger(SyncAtlasClustersHandler.name);

  private readonly atlasApiBase = "https://cloud.mongodb.com/api/atlas/v2";

  constructor(
    @Inject(ATLAS_CONNECTION_REPOSITORY)
    private readonly connectionRepo: IAtlasConnectionRepository,
    @Inject(ATLAS_CLUSTER_REPOSITORY)
    private readonly clusterRepo: IAtlasClusterRepository,
    private readonly encryption: AtlasEncryptionService,
  ) {}

  async execute(command: SyncAtlasClustersCommand): Promise<SyncAtlasClustersResult> {
    const { connectionId, orgId } = command;

    // 1. Find the connection
    const connection = await this.connectionRepo.findById(connectionId, orgId);
    if (!connection) {
      throw new NotFoundException(`Atlas connection '${connectionId}' not found`);
    }

    // 2. Decrypt private key
    const privateKey = this.encryption.decrypt(connection.encryptedPrivateKey);

    // 3. Fetch clusters from Atlas API
    const authString = Buffer.from(`${connection.publicKey}:${privateKey}`).toString("base64");
    const response = await fetch(
      `${this.atlasApiBase}/groups/${connection.atlasGroupId}/clusters`,
      {
        method: "GET",
        headers: {
          Accept: "application/vnd.atlas.2023-01-01+json",
          Authorization: `Basic ${authString}`,
        },
      },
    );

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`Atlas API returned ${response.status}: ${body}`);
    }

    const data = (await response.json()) as any;
    const remoteClusters: any[] = Array.isArray(data?.results) ? data.results : [];

    // 4. Get existing stored clusters
    const existingClusters = await this.clusterRepo.findByConnection(connectionId, orgId);
    const existingMap = new Map(existingClusters.map((c) => [c.clusterName, c]));

    // 5. Diff and sync
    const result: SyncAtlasClustersResult = {
      added: 0,
      updated: 0,
      removed: 0,
      totalClusters: remoteClusters.length,
      clusters: [],
    };

    const remoteNames = new Set<string>();

    // Process remote clusters — add or update
    for (const remote of remoteClusters) {
      const clusterName = remote.name;
      remoteNames.add(clusterName);

      const existing = existingMap.get(clusterName);

      const clusterData: Partial<AtlasClusterEntity> = {
        connectionId,
        organizationId: orgId,
        workspaceId: connection.workspaceId,
        clusterName,
        clusterType: remote.clusterType ?? "REPLICASET",
        providerName: remote.providerSettings?.providerName ?? "AWS",
        regionName: remote.providerSettings?.regionName ?? "",
        mongodbVersion: remote.mongoDBVersion ?? "",
        stateName: remote.stateName ?? "IDLE",
        diskSizeGb: remote.diskSizeGB ?? null,
        instanceSizeName: remote.providerSettings?.instanceSizeName ?? "",
        connectionStringSrv: remote.connectionStrings?.standardSrv ?? "",
        connectionStringStd: remote.connectionStrings?.standard ?? "",
        backupEnabled: remote.backupEnabled ?? false,
        pitEnabled: remote.pitEnabled ?? false,
        autoScalingCompute: remote.providerSettings?.autoScaling?.compute ?? {},
        autoScalingDisk: remote.providerSettings?.autoScaling?.diskGB ?? {},
        metadata: {
          groupId: connection.atlasGroupId,
          labels: remote.labels ?? [],
          replicationSpecs: remote.replicationSpecs ?? [],
        },
      };

      if (existing) {
        // Update existing cluster
        await this.clusterRepo.update(existing.id, orgId, clusterData);
        result.updated++;
        result.clusters.push({ clusterName, action: "updated" });
      } else {
        // Create new cluster
        const entity = new AtlasClusterEntity();
        Object.assign(entity, clusterData);
        await this.clusterRepo.save(entity);
        result.added++;
        result.clusters.push({ clusterName, action: "added" });
      }
    }

    // Remove clusters that no longer exist in Atlas
    for (const existing of existingClusters) {
      if (!remoteNames.has(existing.clusterName)) {
        await this.clusterRepo.softDelete(existing.id);
        result.removed++;
        result.clusters.push({ clusterName: existing.clusterName, action: "removed" });
      }
    }

    // 6. Update lastSyncAt on the connection
    await this.connectionRepo.update(connectionId, orgId, {
      lastSyncAt: new Date(),
    } as any);

    this.logger.log(
      `Synced Atlas clusters for connection '${connectionId}': ${result.added} added, ${result.updated} updated, ${result.removed} removed`,
    );

    return result;
  }
}
