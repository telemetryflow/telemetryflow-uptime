import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Inject, NotFoundException, Logger } from "@nestjs/common";
import {
  TestAtlasConnectionCommand,
  TestAtlasConnectionResult,
} from "./test-atlas-connection.command";
import {
  ATLAS_CONNECTION_REPOSITORY,
  IAtlasConnectionRepository,
} from "../../domain/repositories/atlas-connection.repository.interface";
import { AtlasEncryptionService } from "../../infrastructure/encryption/AtlasEncryptionService";

@CommandHandler(TestAtlasConnectionCommand)
export class TestAtlasConnectionHandler
  implements ICommandHandler<TestAtlasConnectionCommand, TestAtlasConnectionResult>
{
  private readonly logger = new Logger(TestAtlasConnectionHandler.name);

  private readonly atlasApiBase = "https://cloud.mongodb.com/api/atlas/v2";

  constructor(
    @Inject(ATLAS_CONNECTION_REPOSITORY)
    private readonly connectionRepo: IAtlasConnectionRepository,
    private readonly encryption: AtlasEncryptionService,
  ) {}

  async execute(command: TestAtlasConnectionCommand): Promise<TestAtlasConnectionResult> {
    const { id, orgId } = command;

    // 1. Find the connection
    const connection = await this.connectionRepo.findById(id, orgId);
    if (!connection) {
      throw new NotFoundException(`Atlas connection '${id}' not found`);
    }

    // 2. Decrypt the private key
    const privateKey = this.encryption.decrypt(connection.encryptedPrivateKey);

    // 3. Make a test API call to list clusters
    const startTime = Date.now();
    try {
      const authString = Buffer.from(`${connection.publicKey}:${privateKey}`).toString("base64");

      const digest = await this.computeDigest("GET", `/api/atlas/v2/groups/${connection.atlasGroupId}/clusters`);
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

      const responseTimeMs = Date.now() - startTime;

      if (!response.ok) {
        const body = await response.text();
        this.logger.warn(`Atlas API test failed for connection '${id}': ${response.status} ${body}`);
        return {
          success: false,
          message: `Atlas API returned status ${response.status}`,
          responseTimeMs,
          error: body,
        };
      }

      const data = await response.json() as any;
      const clusters = Array.isArray(data?.results) ? data.results : [];
      const totalClusters = data?.totalCount ?? clusters.length;

      this.logger.log(
        `Atlas API test succeeded for connection '${id}': ${totalClusters} clusters found in ${responseTimeMs}ms`,
      );

      return {
        success: true,
        message: `Successfully connected to Atlas. Found ${totalClusters} cluster(s).`,
        clusterCount: totalClusters,
        groupId: connection.atlasGroupId,
        responseTimeMs,
      };
    } catch (error) {
      const responseTimeMs = Date.now() - startTime;
      this.logger.error(`Atlas API test error for connection '${id}': ${error.message}`, error.stack);
      return {
        success: false,
        message: `Connection test failed: ${error.message}`,
        responseTimeMs,
        error: error.message,
      };
    }
  }

  private async computeDigest(method: string, path: string): Promise<string> {
    // Simplified digest computation placeholder — Atlas API v2 uses Basic Auth
    // but this can be extended for digest auth if needed
    return "";
  }
}
