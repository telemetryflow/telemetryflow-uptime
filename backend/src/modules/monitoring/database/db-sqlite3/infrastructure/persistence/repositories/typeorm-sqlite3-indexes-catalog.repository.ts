import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { Sqlite3IndexesCatalogEntity } from "../entities/Sqlite3IndexesCatalog.entity";

@Injectable()
export class TypeormSqlite3IndexesCatalogRepository {
  constructor(
    @InjectRepository(Sqlite3IndexesCatalogEntity)
    private readonly repo: Repository<Sqlite3IndexesCatalogEntity>,
  ) {}

  async findByDatabaseId(databaseId: string): Promise<Sqlite3IndexesCatalogEntity[]> {
    return this.repo.find({
      where: { databaseId },
      order: { tableName: "ASC", indexName: "ASC" },
    });
  }

  async findByDatabaseIdAndTableName(
    databaseId: string,
    tableName: string,
  ): Promise<Sqlite3IndexesCatalogEntity[]> {
    return this.repo.find({
      where: { databaseId, tableName },
      order: { indexName: "ASC" },
    });
  }

  async save(entity: Partial<Sqlite3IndexesCatalogEntity>): Promise<Sqlite3IndexesCatalogEntity> {
    return this.repo.save(entity);
  }

  async deleteByDatabaseId(databaseId: string): Promise<void> {
    await this.repo.delete({ databaseId });
  }
}
