import { NetworkConnectionEntity } from "../../infrastructure/persistence/entities/NetworkConnection.entity";

export const NETWORK_CONNECTION_REPOSITORY = Symbol(
  "NETWORK_CONNECTION_REPOSITORY",
);

export interface INetworkConnectionRepository {
  findById(id: string): Promise<NetworkConnectionEntity | null>;
  findByNodeId(nodeId: string): Promise<NetworkConnectionEntity[]>;
  findByOrganizationId(
    organizationId: string,
  ): Promise<NetworkConnectionEntity[]>;
  create(
    entity: Partial<NetworkConnectionEntity>,
  ): Promise<NetworkConnectionEntity>;
  delete(id: string): Promise<void>;
}
