import { AwsCredential } from "../entities/aws-credential.entity";

export const AWS_CREDENTIAL_REPOSITORY = Symbol("AWS_CREDENTIAL_REPOSITORY");

export interface IAwsCredentialRepository {
  /**
   * Find a credential by its ID.
   */
  findById(id: string): Promise<AwsCredential | null>;

  /**
   * Find a credential by organization and credential name.
   */
  findByOrgAndName(
    organizationId: string,
    credentialName: string,
  ): Promise<AwsCredential | null>;

  /**
   * Find all credentials for an organization.
   */
  findByOrganization(organizationId: string): Promise<AwsCredential[]>;

  /**
   * Find the default credential for an organization.
   */
  findDefault(organizationId: string): Promise<AwsCredential | null>;

  /**
   * Find all credentials that need validation (last validated > 1 hour ago or never).
   */
  findStale(organizationId: string, staleAfterMs?: number): Promise<AwsCredential[]>;

  /**
   * Save a credential (create or update).
   */
  save(credential: AwsCredential): Promise<AwsCredential>;

  /**
   * Soft-delete a credential.
   */
  delete(id: string): Promise<void>;

  /**
   * Count credentials for an organization.
   */
  countByOrganization(organizationId: string): Promise<number>;
}
