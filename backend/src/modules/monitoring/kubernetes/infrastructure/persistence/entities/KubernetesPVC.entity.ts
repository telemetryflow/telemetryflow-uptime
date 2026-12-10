import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  ManyToOne,
  JoinColumn,
} from "typeorm";
import { KubernetesClusterEntity } from "./KubernetesCluster.entity";
import { KubernetesNamespaceEntity } from "./KubernetesNamespace.entity";

@Entity("kubernetes_persistent_volume_claims")
@Index(["clusterId"])
@Index(["namespaceId", "clusterId"])
@Index(["organizationId", "clusterId"])
@Index(["storageClassName", "clusterId"])
@Index(["phase", "clusterId"])
@Index(["name", "clusterId", "namespaceId"])
export class KubernetesPVCEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ type: "uuid", name: "cluster_id" })
  clusterId: string;

  @ManyToOne(() => KubernetesClusterEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "cluster_id" })
  cluster: KubernetesClusterEntity;

  @Column({ type: "uuid", name: "namespace_id", nullable: true })
  namespaceId: string;

  // FK: pvcs → namespaces (SET NULL on namespace delete)
  @ManyToOne(() => KubernetesNamespaceEntity, { onDelete: "SET NULL", nullable: true, createForeignKeyConstraints: false })
  @JoinColumn({ name: "namespace_id" })
  namespace: KubernetesNamespaceEntity;

  @Column({ type: "uuid", name: "organization_id" })
  organizationId: string;

  @Column({ type: "varchar", length: 255 })
  name: string;

  @Column({ type: "varchar", length: 255, nullable: true })
  uid: string;

  @Column({ type: "jsonb", default: [], name: "access_modes" })
  accessModes: string[];

  @Column({ type: "varchar", length: 255, name: "storage_class_name" })
  storageClassName: string;

  @Column({ type: "varchar", length: 255, nullable: true, name: "volume_name" })
  volumeName: string;

  @Column({
    type: "varchar",
    length: 20,
    default: "Filesystem",
    name: "volume_mode",
  })
  volumeMode: string;

  @Column({ type: "varchar", length: 20 })
  phase: string;

  @Column({ type: "jsonb", default: {} })
  resources: Record<string, unknown>;

  @Column({ type: "jsonb", default: {} })
  labels: Record<string, string>;

  @Column({ type: "jsonb", default: {} })
  annotations: Record<string, string>;

  @Column({ type: "jsonb", nullable: true })
  selector: Record<string, unknown>;

  @Column({ type: "jsonb", default: [] })
  conditions: Record<string, unknown>[];

  @CreateDateColumn({ type: "timestamp", name: "created_at" })
  createdAt: Date;

  @UpdateDateColumn({ type: "timestamp", name: "updated_at" })
  updatedAt: Date;
}
