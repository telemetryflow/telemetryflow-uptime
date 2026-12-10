import { ItsmConnection } from "../aggregates/ItsmConnection";
import { ItsmProvider } from "../value-objects/ItsmProvider";

export const ITSM_CONNECTION_REPOSITORY = Symbol("ITSM_CONNECTION_REPOSITORY");

export interface IItsmConnectionRepository {
  findById(id: string): Promise<ItsmConnection | null>;
  findByOrganization(organizationId: string): Promise<ItsmConnection[]>;
  /** Enabled outbound-capable connections for an org (used to fan out incident pushes). */
  findOutboundEnabled(organizationId: string): Promise<ItsmConnection[]>;
  findByProvider(
    organizationId: string,
    provider: ItsmProvider,
  ): Promise<ItsmConnection[]>;
  save(connection: ItsmConnection): Promise<void>;
  softDelete(id: string, organizationId: string): Promise<void>;
}
