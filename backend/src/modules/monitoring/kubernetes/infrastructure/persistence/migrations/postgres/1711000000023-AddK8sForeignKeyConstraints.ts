import { MigrationInterface, QueryRunner } from "typeorm";
import { BaseMigration } from "@/database/shared/BaseMigration";

/**
 * Add Foreign Key Constraints for Kubernetes Hierarchy
 *
 * Enforces the full resource hierarchy at the database level:
 *
 *   cluster
 *     ├── nodes              (cluster_id FK already exists via CASCADE)
 *     ├── namespaces         (cluster_id FK already exists via CASCADE)
 *     │     ├── deployments  (namespace_id FK — SET NULL, nullable by design)
 *     │     ├── pods         (namespace_id FK — SET NULL, nullable by design)
 *     │     ├── pvcs         (namespace_id FK — SET NULL, nullable by design)
 *     │     ├── workloads    (namespace_id FK — SET NULL, nullable by design)
 *     │     ├── services     (namespace_id FK — SET NULL, nullable by design)
 *     │     └── events       (namespace_id FK — SET NULL, nullable by design)
 *     ├── pods               (node_id FK — SET NULL when node removed)
 *     └── pvs                (no namespace FK — cluster-scoped resource)
 *
 * All namespace_id and node_id columns are nullable by design:
 * - Resources may arrive before their parent namespace/node is resolved during sync.
 * - ON DELETE SET NULL preserves child records when parent is removed.
 *
 * Orphaned FK cleanup is run before adding constraints to prevent constraint violation
 * on existing data that may reference non-existent parents.
 */
export class AddK8sForeignKeyConstraints1711000000023
  extends BaseMigration
  implements MigrationInterface
{
  name = "AddK8sForeignKeyConstraints1711000000023";
  moduleName = "monitoring-kubernetes";

  async up(queryRunner: QueryRunner): Promise<void> {
    this.log("Adding K8s hierarchy FK constraints...");

    // ── Cleanup orphaned references before adding constraints ──────────────────
    this.log("Cleaning orphaned namespace_id references...");

    await queryRunner.query(`
      UPDATE kubernetes_pods
        SET namespace_id = NULL
        WHERE namespace_id IS NOT NULL
          AND namespace_id NOT IN (SELECT id FROM kubernetes_namespaces)
    `);
    await queryRunner.query(`
      UPDATE kubernetes_deployments
        SET namespace_id = NULL
        WHERE namespace_id IS NOT NULL
          AND namespace_id NOT IN (SELECT id FROM kubernetes_namespaces)
    `);
    await queryRunner.query(`
      UPDATE kubernetes_persistent_volume_claims
        SET namespace_id = NULL
        WHERE namespace_id IS NOT NULL
          AND namespace_id NOT IN (SELECT id FROM kubernetes_namespaces)
    `);
    await queryRunner.query(`
      UPDATE kubernetes_workloads
        SET namespace_id = NULL
        WHERE namespace_id IS NOT NULL
          AND namespace_id NOT IN (SELECT id FROM kubernetes_namespaces)
    `);
    await queryRunner.query(`
      UPDATE kubernetes_services
        SET namespace_id = NULL
        WHERE namespace_id IS NOT NULL
          AND namespace_id NOT IN (SELECT id FROM kubernetes_namespaces)
    `);
    await queryRunner.query(`
      UPDATE kubernetes_events
        SET namespace_id = NULL
        WHERE namespace_id IS NOT NULL
          AND namespace_id NOT IN (SELECT id FROM kubernetes_namespaces)
    `);

    this.log("Cleaning orphaned node_id references...");
    await queryRunner.query(`
      UPDATE kubernetes_pods
        SET node_id = NULL
        WHERE node_id IS NOT NULL
          AND node_id NOT IN (SELECT id FROM kubernetes_nodes)
    `);

    // ── pods → namespaces ──────────────────────────────────────────────────────
    this.log("Adding FK: kubernetes_pods.namespace_id → kubernetes_namespaces.id");
    await queryRunner.query(`
      ALTER TABLE kubernetes_pods
        ADD CONSTRAINT FK_k8s_pods_namespace
        FOREIGN KEY (namespace_id)
        REFERENCES kubernetes_namespaces(id)
        ON DELETE SET NULL
        DEFERRABLE INITIALLY DEFERRED
    `);

    // ── pods → nodes ───────────────────────────────────────────────────────────
    this.log("Adding FK: kubernetes_pods.node_id → kubernetes_nodes.id");
    await queryRunner.query(`
      ALTER TABLE kubernetes_pods
        ADD CONSTRAINT FK_k8s_pods_node
        FOREIGN KEY (node_id)
        REFERENCES kubernetes_nodes(id)
        ON DELETE SET NULL
        DEFERRABLE INITIALLY DEFERRED
    `);

    // ── deployments → namespaces ───────────────────────────────────────────────
    this.log("Adding FK: kubernetes_deployments.namespace_id → kubernetes_namespaces.id");
    await queryRunner.query(`
      ALTER TABLE kubernetes_deployments
        ADD CONSTRAINT FK_k8s_deployments_namespace
        FOREIGN KEY (namespace_id)
        REFERENCES kubernetes_namespaces(id)
        ON DELETE SET NULL
        DEFERRABLE INITIALLY DEFERRED
    `);

    // ── pvcs → namespaces ──────────────────────────────────────────────────────
    this.log("Adding FK: kubernetes_persistent_volume_claims.namespace_id → kubernetes_namespaces.id");
    await queryRunner.query(`
      ALTER TABLE kubernetes_persistent_volume_claims
        ADD CONSTRAINT FK_k8s_pvcs_namespace
        FOREIGN KEY (namespace_id)
        REFERENCES kubernetes_namespaces(id)
        ON DELETE SET NULL
        DEFERRABLE INITIALLY DEFERRED
    `);

    // ── workloads → namespaces ─────────────────────────────────────────────────
    this.log("Adding FK: kubernetes_workloads.namespace_id → kubernetes_namespaces.id");
    await queryRunner.query(`
      ALTER TABLE kubernetes_workloads
        ADD CONSTRAINT FK_k8s_workloads_namespace
        FOREIGN KEY (namespace_id)
        REFERENCES kubernetes_namespaces(id)
        ON DELETE SET NULL
        DEFERRABLE INITIALLY DEFERRED
    `);

    // ── services → namespaces ──────────────────────────────────────────────────
    this.log("Adding FK: kubernetes_services.namespace_id → kubernetes_namespaces.id");
    await queryRunner.query(`
      ALTER TABLE kubernetes_services
        ADD CONSTRAINT FK_k8s_services_namespace
        FOREIGN KEY (namespace_id)
        REFERENCES kubernetes_namespaces(id)
        ON DELETE SET NULL
        DEFERRABLE INITIALLY DEFERRED
    `);

    // ── events → namespaces ────────────────────────────────────────────────────
    this.log("Adding FK: kubernetes_events.namespace_id → kubernetes_namespaces.id");
    await queryRunner.query(`
      ALTER TABLE kubernetes_events
        ADD CONSTRAINT FK_k8s_events_namespace
        FOREIGN KEY (namespace_id)
        REFERENCES kubernetes_namespaces(id)
        ON DELETE SET NULL
        DEFERRABLE INITIALLY DEFERRED
    `);

    this.log("K8s hierarchy FK constraints added successfully");
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    this.log("Dropping K8s hierarchy FK constraints...");

    await queryRunner.query(`ALTER TABLE kubernetes_events DROP CONSTRAINT IF EXISTS FK_k8s_events_namespace`);
    await queryRunner.query(`ALTER TABLE kubernetes_services DROP CONSTRAINT IF EXISTS FK_k8s_services_namespace`);
    await queryRunner.query(`ALTER TABLE kubernetes_workloads DROP CONSTRAINT IF EXISTS FK_k8s_workloads_namespace`);
    await queryRunner.query(`ALTER TABLE kubernetes_persistent_volume_claims DROP CONSTRAINT IF EXISTS FK_k8s_pvcs_namespace`);
    await queryRunner.query(`ALTER TABLE kubernetes_deployments DROP CONSTRAINT IF EXISTS FK_k8s_deployments_namespace`);
    await queryRunner.query(`ALTER TABLE kubernetes_pods DROP CONSTRAINT IF EXISTS FK_k8s_pods_node`);
    await queryRunner.query(`ALTER TABLE kubernetes_pods DROP CONSTRAINT IF EXISTS FK_k8s_pods_namespace`);

    this.log("K8s hierarchy FK constraints dropped");
  }
}