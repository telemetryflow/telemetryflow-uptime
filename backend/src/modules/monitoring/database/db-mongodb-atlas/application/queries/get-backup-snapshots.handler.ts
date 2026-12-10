import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { Inject, NotFoundException, Logger } from "@nestjs/common";
import { GetBackupSnapshotsQuery } from "./get-backup-snapshots.query";
import {
  ATLAS_CONNECTION_REPOSITORY,
  IAtlasConnectionRepository,
} from "../../domain/repositories/atlas-connection.repository.interface";
import { AtlasEncryptionService } from "../../infrastructure/encryption/AtlasEncryptionService";

export interface AtlasSnapshot {
  id: string;
  snapshotType: string;
  status: string;
  created: string;
  expires: string;
  mongoDBVersion: string;
  snapshotSizeBytes: number;
  clusterName: string;
  description?: string;
  frequencyType?: string;
}

export interface GetBackupSnapshotsResult {
  connectionId: string;
  clusterName: string;
  items: AtlasSnapshot[];
  totalCount: number;
  page: number;
  limit: number;
}

@QueryHandler(GetBackupSnapshotsQuery)
export class GetBackupSnapshotsHandler
  implements IQueryHandler<GetBackupSnapshotsQuery, GetBackupSnapshotsResult>
{
  private readonly logger = new Logger(GetBackupSnapshotsHandler.name);

  private readonly atlasApiBase = "https://cloud.mongodb.com/api/atlas/v2";

  constructor(
    @Inject(ATLAS_CONNECTION_REPOSITORY)
    private readonly connectionRepo: IAtlasConnectionRepository,
    private readonly encryption: AtlasEncryptionService,
  ) {}

  async execute(query: GetBackupSnapshotsQuery): Promise<GetBackupSnapshotsResult> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    // 1. Find connection
    const connection = await this.connectionRepo.findById(query.connectionId, query.orgId);
    if (!connection) {
      throw new NotFoundException(`Atlas connection '${query.connectionId}' not found`);
    }

    // 2. Decrypt private key
    const privateKey = this.encryption.decrypt(connection.encryptedPrivateKey);

    // 3. Fetch snapshots from Atlas API
    const authString = Buffer.from(`${connection.publicKey}:${privateKey}`).toString("base64");
    const url = `${this.atlasApiBase}/groups/${connection.atlasGroupId}/clusters/${query.clusterName}/backup/snapshots?pageNum=${page}&itemsPerPage=${limit}`;

    try {
      const response = await fetch(url, {
        method: "GET",
        headers: {
          Accept: "application/vnd.atlas.2023-01-01+json",
          Authorization: `Basic ${authString}`,
        },
      });

      if (!response.ok) {
        const body = await response.text();
        this.logger.warn(
          `Failed to fetch snapshots for cluster '${query.clusterName}': ${response.status} ${body}`,
        );
        return {
          connectionId: query.connectionId,
          clusterName: query.clusterName,
          items: [],
          totalCount: 0,
          page,
          limit,
        };
      }

      const data = (await response.json()) as any;
      const results: any[] = Array.isArray(data?.results) ? data.results : [];
      const totalCount = data?.totalCount ?? results.length;

      const items: AtlasSnapshot[] = results.map((r) => ({
        id: r.id ?? "",
        snapshotType: r.snapshotType ?? "",
        status: r.status ?? "",
        created: r.createdAt ?? "",
        expires: r.expiresAt ?? "",
        mongoDBVersion: r.mongoDBVersion ?? "",
        snapshotSizeBytes: r.snapshotSizeBytes ?? 0,
        clusterName: r.clusterName ?? query.clusterName,
        description: r.description ?? undefined,
        frequencyType: r.frequencyType ?? undefined,
      }));

      return {
        connectionId: query.connectionId,
        clusterName: query.clusterName,
        items,
        totalCount,
        page,
        limit,
      };
    } catch (error) {
      this.logger.error(
        `Error fetching backup snapshots: ${error.message}`,
        error.stack,
      );
      return {
        connectionId: query.connectionId,
        clusterName: query.clusterName,
        items: [],
        totalCount: 0,
        page,
        limit,
      };
    }
  }
}
