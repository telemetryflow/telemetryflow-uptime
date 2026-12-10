import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { NotificationChannelEntity } from "../entities/NotificationChannel.entity";
import { ChannelConfigCipher } from "../crypto/ChannelConfigCipher";

@Injectable()
export class NotificationChannelRepository {
  constructor(
    @InjectRepository(NotificationChannelEntity)
    private readonly repository: Repository<NotificationChannelEntity>,
    private readonly configCipher: ChannelConfigCipher,
  ) {}

  async findById(id: string): Promise<NotificationChannelEntity | null> {
    const entity = await this.repository.findOne({ where: { id } });
    return this.decryptEntity(entity);
  }

  async findByOrganizationId(
    organizationId: string,
    options: { enabled?: boolean } = {},
  ): Promise<NotificationChannelEntity[]> {
    const queryBuilder = this.repository
      .createQueryBuilder("channel")
      .where("channel.organization_id = :organizationId", { organizationId });

    if (options.enabled !== undefined) {
      queryBuilder.andWhere("channel.enabled = :enabled", {
        enabled: options.enabled,
      });
    }

    const entities = await queryBuilder.orderBy("channel.name", "ASC").getMany();
    return entities.map((entity) => this.decryptEntity(entity)!);
  }

  async findByType(
    organizationId: string,
    type: string,
  ): Promise<NotificationChannelEntity[]> {
    const entities = await this.repository.find({
      where: { organizationId, type },
      order: { name: "ASC" },
    });
    return entities.map((entity) => this.decryptEntity(entity)!);
  }

  async create(
    data: Partial<NotificationChannelEntity>,
  ): Promise<NotificationChannelEntity> {
    const entity = this.repository.create(this.encryptData(data));
    const saved = await this.repository.save(entity);
    return this.decryptEntity(saved)!;
  }

  async update(
    id: string,
    data: Partial<NotificationChannelEntity>,
  ): Promise<void> {
    await this.repository.update(id, this.encryptData(data));
  }

  async delete(id: string): Promise<void> {
    await this.repository.delete(id);
  }

  async updateVerified(
    id: string,
    verified: boolean,
    lastTestedAt?: Date,
  ): Promise<void> {
    const updateData: Partial<NotificationChannelEntity> = { verified };

    if (lastTestedAt) {
      updateData.lastTestedAt = lastTestedAt;
    }

    await this.repository.update(id, updateData);
  }

  /**
   * Returns a copy of the persistence payload with the secret sub-fields of
   * `config` encrypted at rest. Immutable — the caller's object is untouched.
   */
  private encryptData(
    data: Partial<NotificationChannelEntity>,
  ): Partial<NotificationChannelEntity> {
    if (data.config === undefined) {
      return data;
    }
    return { ...data, config: this.configCipher.encryptConfig(data.config) };
  }

  /**
   * Returns a copy of a loaded entity with the secret sub-fields of `config`
   * decrypted for use by the application. Legacy plaintext values pass through.
   */
  private decryptEntity(
    entity: NotificationChannelEntity | null,
  ): NotificationChannelEntity | null {
    if (!entity) {
      return entity;
    }
    entity.config = this.configCipher.decryptConfig(entity.config);
    return entity;
  }
}
