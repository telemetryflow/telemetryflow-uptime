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

@Entity("sqlite3_tables_catalog")
@Index(["databaseId"])
export class Sqlite3TablesCatalogEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ name: "database_id", type: "uuid" })
  databaseId: string;

  @Column({ name: "table_name", length: 255 })
  tableName: string;

  @Column({ name: "table_type", length: 64, default: "table" })
  tableType: string;

  @Column({ name: "sql_definition", type: "text", nullable: true })
  sqlDefinition: string;

  @Column({ name: "row_count", type: "bigint", default: 0 })
  rowCount: number;

  @Column({ name: "column_count", default: 0 })
  columnCount: number;

  @Column({ name: "index_count", default: 0 })
  indexCount: number;

  @Column({ name: "without_rowid", default: false })
  withoutRowid: boolean;

  @Column({ name: "strict_mode", default: false })
  strictMode: boolean;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;

  @ManyToOne(() => Sqlite3DatabaseEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "database_id" })
  database: Sqlite3DatabaseEntity;
}
