import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { Sqlite3TablesCatalogEntity } from "../entities/Sqlite3TablesCatalog.entity";

@Injectable()
export class TypeormSqlite3TablesCatalogRepository {
  constructor(
    @InjectRepository(Sqlite3TablesCatalogEntity)
    private readonly repo: Repository<Sqlite3TablesCatalogEntity>,
  ) {}

  async findByDatabaseId(databaseId: string): Promise<Sqlite3TablesCatalogEntity[]> {
    return this.repo.find({
      where: { databaseId },
      order: { tableName: "ASC" },
    });
  }

  async save(entity: Partial<Sqlite3TablesCatalogEntity>): Promise<Sqlite3TablesCatalogEntity> {
    return this.repo.save(entity);
  }

  async deleteByDatabaseId(databaseId: string): Promise<void> {
    await this.repo.delete({ databaseId });
  }
}
