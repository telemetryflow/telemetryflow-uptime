import { MigrationInterface, QueryRunner, TableColumn } from "typeorm";

export class AddK8sServiceNetworkColumns1711000000025
  implements MigrationInterface
{
  name = "AddK8sServiceNetworkColumns1711000000025";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.addColumns("kubernetes_services", [
      new TableColumn({
        name: "external_ips",
        type: "jsonb",
        default: "'[]'",
        isNullable: false,
      }),
      new TableColumn({
        name: "ports",
        type: "jsonb",
        default: "'[]'",
        isNullable: false,
      }),
      new TableColumn({
        name: "selector",
        type: "jsonb",
        default: "'{}'",
        isNullable: true,
      }),
    ]);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropColumn("kubernetes_services", "selector");
    await queryRunner.dropColumn("kubernetes_services", "ports");
    await queryRunner.dropColumn("kubernetes_services", "external_ips");
  }
}
