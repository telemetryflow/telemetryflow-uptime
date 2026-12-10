import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from "typeorm";
import { Sqlite3DatabaseEntity } from "./Sqlite3Database.entity";

@Entity("sqlite3_indexes_catalog")
@Index(["databaseId"])
export class Sqlite3IndexesCatalogEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ name: "database_id", type: "uuid" })
  databaseId: string;

  @Column({ name: "index_name", length: 255 })
  indexName: string;

  @Column({ name: "table_name", length: 255 })
  tableName: string;

  @Column({ name: "is_unique", default: false })
  isUnique: boolean;

  @Column({ name: "is_primary", default: false })
  isPrimary: boolean;

  @Column({ type: "jsonb", nullable: true })
  columns: string[];

  @Column({ name: "sql_definition", type: "text", nullable: true })
  sqlDefinition: string;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;

  @ManyToOne(() => Sqlite3DatabaseEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "database_id" })
  database: Sqlite3DatabaseEntity;
}
