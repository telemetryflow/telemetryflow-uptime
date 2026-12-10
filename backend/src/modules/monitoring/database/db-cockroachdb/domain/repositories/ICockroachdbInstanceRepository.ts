/* istanbul ignore file */
import { CockroachDBInstance } from "../entities/cockroachdb-instance.entity";

export interface ICockroachdbInstanceRepository {
  findByOrganization(
    organizationId: string,
    page?: number,
    limit?: number,
  ): Promise<[CockroachDBInstance[], number]>;

  findById(id: string, organizationId: string): Promise<CockroachDBInstance | null>;

  findByClusterId(clusterId: string, organizationId: string): Promise<CockroachDBInstance | null>;

  save(instance: CockroachDBInstance): Promise<CockroachDBInstance>;

  remove(id: string, organizationId: string): Promise<void>;
}
