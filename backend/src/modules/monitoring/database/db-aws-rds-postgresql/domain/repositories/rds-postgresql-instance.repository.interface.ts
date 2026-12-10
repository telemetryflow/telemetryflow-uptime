import { RdsPostgresqlInstance, InstanceStatus } from "../entities/rds-postgresql-instance.entity";

export const RDS_POSTGRESQL_INSTANCE_REPOSITORY = Symbol(
  "RDS_POSTGRESQL_INSTANCE_REPOSITORY",
);

export interface IRdsPostgresqlInstanceRepository {
  /**
   * Find an instance by its ID.
   */
  findById(id: string): Promise<RdsPostgresqlInstance | null>;

  /**
   * Find an instance by organization and DB instance identifier.
   */
  findByOrgAndIdentifier(
    organizationId: string,
    dbInstanceIdentifier: string,
  ): Promise<RdsPostgresqlInstance | null>;

  /**
   * Find all instances for an organization.
   */
  findByOrganization(organizationId: string): Promise<RdsPostgresqlInstance[]>;

  /**
   * Find all instances using a specific credential.
   */
  findByCredentialId(credentialId: string): Promise<RdsPostgresqlInstance[]>;

  /**
   * Find instances by status.
   */
  findByStatus(
    organizationId: string,
    status: InstanceStatus,
  ): Promise<RdsPostgresqlInstance[]>;

  /**
   * Find all read replicas in an organization.
   */
  findReadReplicas(organizationId: string): Promise<RdsPostgresqlInstance[]>;

  /**
   * Find all Multi-AZ instances in an organization.
   */
  findMultiAzInstances(organizationId: string): Promise<RdsPostgresqlInstance[]>;

  /**
   * Find instances with Performance Insights enabled.
   */
  findWithPerformanceInsights(organizationId: string): Promise<RdsPostgresqlInstance[]>;

  /**
   * Find instances with Enhanced Monitoring enabled.
   */
  findWithEnhancedMonitoring(organizationId: string): Promise<RdsPostgresqlInstance[]>;

  /**
   * Find instances that need sync (lastSyncAt is older than threshold).
   */
  findStale(organizationId: string, staleAfterMs?: number): Promise<RdsPostgresqlInstance[]>;

  /**
   * Save an instance (create or update).
   */
  save(instance: RdsPostgresqlInstance): Promise<RdsPostgresqlInstance>;

  /**
   * Save a batch of instances.
   */
  saveBatch(instances: RdsPostgresqlInstance[]): Promise<void>;

  /**
   * Soft-delete an instance.
   */
  delete(id: string): Promise<void>;

  /**
   * Count instances for an organization.
   */
  countByOrganization(organizationId: string): Promise<number>;

  /**
   * Count instances by status.
   */
  countByStatus(
    organizationId: string,
    status: InstanceStatus,
  ): Promise<number>;
}
