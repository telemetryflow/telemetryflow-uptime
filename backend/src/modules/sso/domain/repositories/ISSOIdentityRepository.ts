import { SSOIdentity } from '../aggregates/SSOIdentity';

export interface ISSOIdentityRepository {
  findByUserId(userId: string): Promise<SSOIdentity[]>;
  findByProviderAndExternalId(
    provider: string,
    externalId: string,
  ): Promise<SSOIdentity | null>;
  save(identity: SSOIdentity): Promise<void>;
  delete(id: string): Promise<void>;
}
