import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { Inject, NotFoundException, Logger } from "@nestjs/common";
import { GetAtlasAlertsQuery } from "./get-atlas-alerts.query";
import {
  ATLAS_CONNECTION_REPOSITORY,
  IAtlasConnectionRepository,
} from "../../domain/repositories/atlas-connection.repository.interface";
import { AtlasEncryptionService } from "../../infrastructure/encryption/AtlasEncryptionService";

export interface AtlasAlert {
  id: string;
  alertConfigId: string;
  eventTypeName: string;
  status: string;
  severity: string;
  hostname: string;
  port: number;
  hostId: string;
  clusterName: string;
  replicaSetName: string;
  message: string;
  created: string;
  updated: string;
  resolved?: string;
  metricName?: string;
  metricThreshold?: number;
  currentValue?: number;
}

export interface GetAtlasAlertsResult {
  connectionId: string;
  items: AtlasAlert[];
  totalCount: number;
  page: number;
  limit: number;
}

@QueryHandler(GetAtlasAlertsQuery)
export class GetAtlasAlertsHandler
  implements IQueryHandler<GetAtlasAlertsQuery, GetAtlasAlertsResult>
{
  private readonly logger = new Logger(GetAtlasAlertsHandler.name);

  private readonly atlasApiBase = "https://cloud.mongodb.com/api/atlas/v2";

  constructor(
    @Inject(ATLAS_CONNECTION_REPOSITORY)
    private readonly connectionRepo: IAtlasConnectionRepository,
    private readonly encryption: AtlasEncryptionService,
  ) {}

  async execute(query: GetAtlasAlertsQuery): Promise<GetAtlasAlertsResult> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    // 1. Find connection
    const connection = await this.connectionRepo.findById(query.connectionId, query.orgId);
    if (!connection) {
      throw new NotFoundException(`Atlas connection '${query.connectionId}' not found`);
    }

    // 2. Decrypt private key
    const privateKey = this.encryption.decrypt(connection.encryptedPrivateKey);

    // 3. Fetch alerts from Atlas API
    const authString = Buffer.from(`${connection.publicKey}:${privateKey}`).toString("base64");

    let url = `${this.atlasApiBase}/groups/${connection.atlasGroupId}/alerts?pageNum=${page}&itemsPerPage=${limit}`;
    if (query.status) {
      url += `&status=${query.status}`;
    }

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
          `Failed to fetch Atlas alerts for connection '${query.connectionId}': ${response.status} ${body}`,
        );
        return {
          connectionId: query.connectionId,
          items: [],
          totalCount: 0,
          page,
          limit,
        };
      }

      const data = (await response.json()) as any;
      const results: any[] = Array.isArray(data?.results) ? data.results : [];
      const totalCount = data?.totalCount ?? results.length;

      const items: AtlasAlert[] = results.map((r) => ({
        id: r.id ?? "",
        alertConfigId: r.alertConfigId ?? "",
        eventTypeName: r.eventTypeName ?? "",
        status: r.status ?? "",
        severity: r.severity ?? "",
        hostname: r.hostname ?? "",
        port: r.port ?? 0,
        hostId: r.hostId ?? "",
        clusterName: r.clusterName ?? "",
        replicaSetName: r.replicaSetName ?? "",
        message: r.message ?? "",
        created: r.created ?? "",
        updated: r.updated ?? "",
        resolved: r.resolved ?? undefined,
        metricName: r.metricName ?? undefined,
        metricThreshold: r.metricThreshold?.threshold ?? undefined,
        currentValue: r.currentValue?.number ?? undefined,
      }));

      return {
        connectionId: query.connectionId,
        items,
        totalCount,
        page,
        limit,
      };
    } catch (error) {
      this.logger.error(
        `Error fetching Atlas alerts: ${error.message}`,
        error.stack,
      );
      return {
        connectionId: query.connectionId,
        items: [],
        totalCount: 0,
        page,
        limit,
      };
    }
  }
}
