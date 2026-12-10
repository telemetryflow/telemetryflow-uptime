import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, IsNull } from "typeorm";
import { Sqlite3DatabaseEntity } from "../entities/Sqlite3Database.entity";

@Injectable()
export class TypeormSqlite3DatabaseRepository {
  constructor(
    @InjectRepository(Sqlite3DatabaseEntity)
    private readonly repo: Repository<Sqlite3DatabaseEntity>,
  ) {}

  async findByOrganization(organizationId: string): Promise<Sqlite3DatabaseEntity[]> {
    return this.repo.find({
      where: { organizationId, deletedAt: IsNull() },
      order: { createdAt: "DESC" },
    });
  }

  async findById(id: string): Promise<Sqlite3DatabaseEntity | null> {
    return this.repo.findOne({
      where: { id, deletedAt: IsNull() },
    });
  }

  async findByName(organizationId: string, name: string): Promise<Sqlite3DatabaseEntity | null> {
    return this.repo.findOne({
      where: { organizationId, name, deletedAt: IsNull() },
    });
  }

  async save(entity: Partial<Sqlite3DatabaseEntity>): Promise<Sqlite3DatabaseEntity> {
    return this.repo.save(entity);
  }

  async delete(id: string): Promise<void> {
    await this.repo.delete(id);
  }

  async countByOrganization(organizationId: string): Promise<number> {
    return this.repo.count({
      where: { organizationId, deletedAt: IsNull() },
    });
  }

  async countByStatus(organizationId: string, status: string): Promise<number> {
    return this.repo.count({
      where: { organizationId, status, deletedAt: IsNull() },
    });
  }
}
