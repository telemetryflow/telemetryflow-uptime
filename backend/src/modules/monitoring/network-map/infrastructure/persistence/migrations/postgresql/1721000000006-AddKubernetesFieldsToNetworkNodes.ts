import { MigrationInterface, QueryRunner } from "typeorm";

export class AddKubernetesFieldsToNetworkNodes1721000000006
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Add K8S-specific columns for topology rendering
    await queryRunner.query(`
      ALTER TABLE network_map_nodes
        ADD COLUMN IF NOT EXISTS kubernetes_resource_type VARCHAR(50),
        ADD COLUMN IF NOT EXISTS kubernetes_id UUID,
        ADD COLUMN IF NOT EXISTS kubernetes_cluster_name VARCHAR(255),
        ADD COLUMN IF NOT EXISTS kubernetes_namespace VARCHAR(255),
        ADD COLUMN IF NOT EXISTS pod_ip VARCHAR(45),
        ADD COLUMN IF NOT EXISTS service_cluster_ip VARCHAR(45),
        ADD COLUMN IF NOT EXISTS parent_node_id UUID,
        ADD COLUMN IF NOT EXISTS kubernetes_labels JSONB
    `);

    // Add new node types to the enum (service, ingress, namespace, deployment)
    await queryRunner.query(`
      DO $$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'service' AND enumtypid = (SELECT oid FROM pg_type WHERE typname = 'node_type')) THEN
          ALTER TYPE node_type ADD VALUE IF NOT EXISTS 'service';
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'ingress' AND enumtypid = (SELECT oid FROM pg_type WHERE typname = 'node_type')) THEN
          ALTER TYPE node_type ADD VALUE IF NOT EXISTS 'ingress';
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'namespace' AND enumtypid = (SELECT oid FROM pg_type WHERE typname = 'node_type')) THEN
          ALTER TYPE node_type ADD VALUE IF NOT EXISTS 'namespace';
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'deployment' AND enumtypid = (SELECT oid FROM pg_type WHERE typname = 'node_type')) THEN
          ALTER TYPE node_type ADD VALUE IF NOT EXISTS 'deployment';
        END IF;
      END $$;
    `);

    // Indexes for K8S queries
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_nodes_k8s_resource_type ON network_map_nodes (kubernetes_resource_type) WHERE kubernetes_resource_type IS NOT NULL;
      CREATE INDEX IF NOT EXISTS idx_nodes_k8s_id ON network_map_nodes (kubernetes_id) WHERE kubernetes_id IS NOT NULL;
      CREATE INDEX IF NOT EXISTS idx_nodes_k8s_cluster ON network_map_nodes (kubernetes_cluster_name) WHERE kubernetes_cluster_name IS NOT NULL;
      CREATE INDEX IF NOT EXISTS idx_nodes_parent ON network_map_nodes (parent_node_id) WHERE parent_node_id IS NOT NULL;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX IF EXISTS idx_nodes_parent;
      DROP INDEX IF EXISTS idx_nodes_k8s_cluster;
      DROP INDEX IF EXISTS idx_nodes_k8s_id;
      DROP INDEX IF EXISTS idx_nodes_k8s_resource_type;
    `);
    await queryRunner.query(`
      ALTER TABLE network_map_nodes
        DROP COLUMN IF EXISTS kubernetes_resource_type,
        DROP COLUMN IF EXISTS kubernetes_id,
        DROP COLUMN IF EXISTS kubernetes_cluster_name,
        DROP COLUMN IF EXISTS kubernetes_namespace,
        DROP COLUMN IF EXISTS pod_ip,
        DROP COLUMN IF EXISTS service_cluster_ip,
        DROP COLUMN IF EXISTS parent_node_id,
        DROP COLUMN IF EXISTS kubernetes_labels
    `);
  }
}
