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

@Entity("kubernetes_persistent_volumes")
@Index(["clusterId"])
@Index(["organizationId", "clusterId"])
@Index(["storageClassName", "clusterId"])
@Index(["phase", "clusterId"])
@Index(["name", "clusterId"])
export class KubernetesPVEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ type: "uuid", name: "cluster_id" })
  clusterId: string;

  @ManyToOne(() => KubernetesClusterEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "cluster_id" })
  cluster: KubernetesClusterEntity;

  @Column({ type: "uuid", name: "organization_id" })
  organizationId: string;

  @Column({ type: "varchar", length: 255 })
  name: string;

  @Column({ type: "varchar", length: 255, nullable: true })
  uid: string;

  @Column({ type: "jsonb", default: {} })
  capacity: Record<string, string>;

  @Column({ type: "jsonb", default: [], name: "access_modes" })
  accessModes: string[];

  @Column({ type: "varchar", length: 20, name: "reclaim_policy" })
  reclaimPolicy: string;

  @Column({ type: "varchar", length: 255, name: "storage_class_name" })
  storageClassName: string;

  @Column({
    type: "varchar",
    length: 20,
    default: "Filesystem",
    name: "volume_mode",
  })
  volumeMode: string;

  @Column({ type: "varchar", length: 20 })
  phase: string;

  @Column({ type: "jsonb", nullable: true, name: "claim_ref" })
  claimRef: Record<string, unknown>;

  @Column({ type: "jsonb", default: {} })
  labels: Record<string, string>;

  @Column({ type: "jsonb", default: {} })
  annotations: Record<string, string>;

  @Column({ type: "jsonb", default: {}, name: "persistent_volume_source" })
  persistentVolumeSource: Record<string, unknown>;

  @Column({ type: "jsonb", nullable: true, name: "mount_options" })
  mountOptions: string[];

  @Column({ type: "jsonb", nullable: true, name: "node_affinity" })
  nodeAffinity: Record<string, unknown>;

  @CreateDateColumn({ type: "timestamp", name: "created_at" })
  createdAt: Date;

  @UpdateDateColumn({ type: "timestamp", name: "updated_at" })
  updatedAt: Date;
}
