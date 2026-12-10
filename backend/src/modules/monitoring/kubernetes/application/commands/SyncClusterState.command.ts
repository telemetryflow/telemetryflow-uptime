import { SyncClusterStateDto } from "../../presentation/dto/SyncClusterState.dto";

export class SyncClusterStateCommand {
  constructor(
    public readonly clusterId: string,
    public readonly organizationId: string,
    public readonly workspaceId: string | undefined,
    public readonly tenantId: string | undefined,
    public readonly payload: SyncClusterStateDto,
  ) {}
}
