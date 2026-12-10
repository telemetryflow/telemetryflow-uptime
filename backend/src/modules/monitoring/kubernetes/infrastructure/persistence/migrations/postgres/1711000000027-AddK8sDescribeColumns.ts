import { MigrationInterface, QueryRunner, TableColumn } from "typeorm";

/**
 * Phase 1b: Add describe-level columns to K8s entities.
 * Enriches existing tables with data needed for kubectl-describe equivalents.
 */
export class AddK8sDescribeColumns1711000000027
  implements MigrationInterface
{
  name = "AddK8sDescribeColumns1711000000027";

  public async up(queryRunner: QueryRunner): Promise<void> {
    // ── kubernetes_pods ──────────────────────────────────────────────────
    await queryRunner.addColumns("kubernetes_pods", [
      new TableColumn({ name: "tolerations", type: "jsonb", default: "'[]'", isNullable: false }),
      new TableColumn({ name: "volumes", type: "jsonb", default: "'[]'", isNullable: false }),
      new TableColumn({ name: "init_containers", type: "jsonb", default: "'[]'", isNullable: false }),
      new TableColumn({ name: "owner_kind", type: "varchar", length: "50", isNullable: true }),
      new TableColumn({ name: "owner_name", type: "varchar", length: "255", isNullable: true }),
      new TableColumn({ name: "service_account", type: "varchar", length: "255", isNullable: true }),
      new TableColumn({ name: "priority", type: "integer", isNullable: true }),
      new TableColumn({ name: "priority_class", type: "varchar", length: "255", isNullable: true }),
      new TableColumn({ name: "dns_policy", type: "varchar", length: "50", isNullable: true }),
      new TableColumn({ name: "host_network", type: "boolean", default: false, isNullable: false }),
      new TableColumn({ name: "node_selector", type: "jsonb", default: "'{}'", isNullable: false }),
    ]);

    // ── kubernetes_nodes ─────────────────────────────────────────────────
    await queryRunner.addColumns("kubernetes_nodes", [
      new TableColumn({ name: "taints", type: "jsonb", default: "'[]'", isNullable: false }),
      new TableColumn({ name: "cpu_allocatable", type: "varchar", length: "50", isNullable: true }),
      new TableColumn({ name: "memory_allocatable", type: "varchar", length: "50", isNullable: true }),
      new TableColumn({ name: "external_ip", type: "varchar", length: "45", isNullable: true }),
      new TableColumn({ name: "architecture", type: "varchar", length: "20", isNullable: true }),
      new TableColumn({ name: "images", type: "jsonb", default: "'[]'", isNullable: false }),
      new TableColumn({ name: "addresses", type: "jsonb", default: "'[]'", isNullable: false }),
      new TableColumn({ name: "system_info", type: "jsonb", isNullable: true }),
    ]);

    // ── kubernetes_deployments ────────────────────────────────────────────
    await queryRunner.addColumns("kubernetes_deployments", [
      new TableColumn({ name: "min_ready_seconds", type: "integer", default: 0, isNullable: false }),
      new TableColumn({ name: "revision_history_limit", type: "integer", isNullable: true }),
      new TableColumn({ name: "progress_deadline_seconds", type: "integer", isNullable: true }),
    ]);

    // ── kubernetes_services ──────────────────────────────────────────────
    await queryRunner.addColumns("kubernetes_services", [
      new TableColumn({ name: "session_affinity", type: "varchar", length: "50", isNullable: true }),
      new TableColumn({ name: "external_traffic_policy", type: "varchar", length: "50", isNullable: true }),
      new TableColumn({ name: "health_check_node_port", type: "integer", isNullable: true }),
    ]);

    // ── kubernetes_namespaces ────────────────────────────────────────────
    await queryRunner.addColumns("kubernetes_namespaces", [
      new TableColumn({ name: "limit_ranges", type: "jsonb", default: "'[]'", isNullable: false }),
    ]);

    // ── kubernetes_clusters (agent_endpoint for Phase 2) ─────────────────
    await queryRunner.addColumns("kubernetes_clusters", [
      new TableColumn({ name: "agent_endpoint", type: "varchar", length: "500", isNullable: true }),
    ]);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // clusters
    await queryRunner.dropColumn("kubernetes_clusters", "agent_endpoint");
    // namespaces
    await queryRunner.dropColumn("kubernetes_namespaces", "limit_ranges");
    // services
    await queryRunner.dropColumn("kubernetes_services", "health_check_node_port");
    await queryRunner.dropColumn("kubernetes_services", "external_traffic_policy");
    await queryRunner.dropColumn("kubernetes_services", "session_affinity");
    // deployments
    await queryRunner.dropColumn("kubernetes_deployments", "progress_deadline_seconds");
    await queryRunner.dropColumn("kubernetes_deployments", "revision_history_limit");
    await queryRunner.dropColumn("kubernetes_deployments", "min_ready_seconds");
    // nodes
    await queryRunner.dropColumn("kubernetes_nodes", "system_info");
    await queryRunner.dropColumn("kubernetes_nodes", "addresses");
    await queryRunner.dropColumn("kubernetes_nodes", "images");
    await queryRunner.dropColumn("kubernetes_nodes", "architecture");
    await queryRunner.dropColumn("kubernetes_nodes", "external_ip");
    await queryRunner.dropColumn("kubernetes_nodes", "memory_allocatable");
    await queryRunner.dropColumn("kubernetes_nodes", "cpu_allocatable");
    await queryRunner.dropColumn("kubernetes_nodes", "taints");
    // pods
    await queryRunner.dropColumn("kubernetes_pods", "node_selector");
    await queryRunner.dropColumn("kubernetes_pods", "host_network");
    await queryRunner.dropColumn("kubernetes_pods", "dns_policy");
    await queryRunner.dropColumn("kubernetes_pods", "priority_class");
    await queryRunner.dropColumn("kubernetes_pods", "priority");
    await queryRunner.dropColumn("kubernetes_pods", "service_account");
    await queryRunner.dropColumn("kubernetes_pods", "owner_name");
    await queryRunner.dropColumn("kubernetes_pods", "owner_kind");
    await queryRunner.dropColumn("kubernetes_pods", "init_containers");
    await queryRunner.dropColumn("kubernetes_pods", "volumes");
    await queryRunner.dropColumn("kubernetes_pods", "tolerations");
  }
}
