import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { MongoReplicaSetEntity } from "../../../domain/entities/mongo-replica-set.entity";

@Injectable()
export class TypeormMongoReplicaSetRepository {
  constructor(
    @InjectRepository(MongoReplicaSetEntity)
    private readonly repo: Repository<MongoReplicaSetEntity>,
  ) {}

  async findById(id: string, organizationId: string): Promise<MongoReplicaSetEntity | null> {
    return this.repo.findOne({ where: { id, organizationId } });
  }

  async findAll(organizationId: string): Promise<MongoReplicaSetEntity[]> {
    return this.repo.find({
      where: { organizationId },
      order: { createdAt: "DESC" },
    });
  }

  async findByName(name: string, organizationId: string): Promise<MongoReplicaSetEntity | null> {
    return this.repo.findOne({ where: { name, organizationId } });
  }

  async save(replicaSet: Partial<MongoReplicaSetEntity>): Promise<MongoReplicaSetEntity> {
    return this.repo.save(replicaSet);
  }

  async update(id: string, data: Partial<MongoReplicaSetEntity>): Promise<MongoReplicaSetEntity> {
    await this.repo.update(id, data);
    return this.repo.findOne({ where: { id } });
  }
}
