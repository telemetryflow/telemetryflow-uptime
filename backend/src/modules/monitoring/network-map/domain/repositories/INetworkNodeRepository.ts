import { NetworkNodeEntity } from "../../infrastructure/persistence/entities/NetworkNode.entity";

export const NETWORK_NODE_REPOSITORY = Symbol("NETWORK_NODE_REPOSITORY");

export interface INetworkNodeRepository {
  findById(id: string): Promise<NetworkNodeEntity | null>;
  findByOrganizationId(organizationId: string): Promise<NetworkNodeEntity[]>;
  findByName(
    organizationId: string,
    name: string,
  ): Promise<NetworkNodeEntity | null>;
  create(entity: Partial<NetworkNodeEntity>): Promise<NetworkNodeEntity>;
  update(id: string, data: Partial<NetworkNodeEntity>): Promise<NetworkNodeEntity>;
  delete(id: string): Promise<void>;
}
