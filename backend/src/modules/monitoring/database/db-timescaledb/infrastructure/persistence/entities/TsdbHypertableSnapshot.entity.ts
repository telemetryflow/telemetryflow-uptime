import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from "typeorm";
import { TsdbInstanceEntity } from "./TsdbInstance.entity";

@Entity("tsdb_hypertable_snapshots")
export class TsdbHypertableSnapshotEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ name: "instance_id" })
  instanceId: string;

  @Column({ name: "hypertable_schema", length: 255 })
  hypertableSchema: string;

  @Column({ name: "hypertable_name", length: 255 })
  hypertableName: string;

  @Column({ name: "num_chunks", default: 0 })
  numChunks: number;

  @Column({ name: "uncompressed_chunk_count", default: 0 })
  uncompressedChunkCount: number;

  @Column({ name: "compressed_chunk_count", default: 0 })
  compressedChunkCount: number;

  @Column({ name: "total_size_bytes", type: "bigint", default: 0 })
  totalSizeBytes: number;

  @Column({ name: "uncompressed_total_bytes", type: "bigint", default: 0 })
  uncompressedTotalBytes: number;

  @Column({ name: "compressed_total_bytes", type: "bigint", default: 0 })
  compressedTotalBytes: number;

  @Column({ name: "compression_ratio", type: "float", default: 1.0 })
  compressionRatio: number;

  @Column({ name: "is_compression_enabled", default: false })
  isCompressionEnabled: boolean;

  @Column({ name: "chunk_interval", length: 100, nullable: true })
  chunkInterval: string;

  @CreateDateColumn({ name: "created_at" })
  createdAt: Date;

  @ManyToOne(() => TsdbInstanceEntity, (i) => i.hypertableSnapshots, { onDelete: "CASCADE" })
  @JoinColumn({ name: "instance_id" })
  instance: TsdbInstanceEntity;
}
