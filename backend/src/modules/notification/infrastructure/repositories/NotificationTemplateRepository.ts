import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, IsNull } from "typeorm";
import { NotificationTemplateEntity } from "../entities/NotificationTemplate.entity";

@Injectable()
export class NotificationTemplateRepository {
  constructor(
    @InjectRepository(NotificationTemplateEntity)
    private readonly repository: Repository<NotificationTemplateEntity>,
  ) {}

  async findById(id: string): Promise<NotificationTemplateEntity | null> {
    return this.repository.findOne({ where: { id } });
  }

  async findByName(
    name: string,
    organizationId?: string,
  ): Promise<NotificationTemplateEntity | null> {
    if (organizationId) {
      return this.repository.findOne({
        where: { name, organizationId },
      });
    }

    // Look for system template (no organization)
    return this.repository.findOne({
      where: { name, organizationId: IsNull() },
    });
  }

  async findByOrganizationId(
    organizationId: string,
    options: { type?: string; enabled?: boolean } = {},
  ): Promise<NotificationTemplateEntity[]> {
    const queryBuilder = this.repository
      .createQueryBuilder("template")
      .where(
        "(template.organization_id = :organizationId OR template.organization_id IS NULL)",
        { organizationId },
      );

    if (options.type) {
      queryBuilder.andWhere("template.type = :type", { type: options.type });
    }

    if (options.enabled !== undefined) {
      queryBuilder.andWhere("template.enabled = :enabled", {
        enabled: options.enabled,
      });
    }

    return queryBuilder.orderBy("template.name", "ASC").getMany();
  }

  async findSystemTemplates(): Promise<NotificationTemplateEntity[]> {
    return this.repository.find({
      where: { isSystem: true },
      order: { name: "ASC" },
    });
  }

  /**
   * Return the template catalog visible to an organization: every system
   * template (organization_id IS NULL) plus the org's own custom templates.
   * Optional category/channel/enabled filters narrow the result.
   *
   * The heavy `body` (full `.hbs` source, ~15 KB each) is intentionally NOT
   * selected — the list view only needs metadata, and the preview pane fetches
   * the full body per-template via {@link findByIdOrKey}. This keeps the catalog
   * response lean (metadata only) instead of shipping every template body.
   */
  async findCatalog(
    organizationId: string,
    options: { category?: string; channel?: string; enabled?: boolean } = {},
  ): Promise<NotificationTemplateEntity[]> {
    const qb = this.repository
      .createQueryBuilder("template")
      .select([
        "template.id",
        "template.organizationId",
        "template.name",
        "template.templateKey",
        "template.type",
        "template.category",
        "template.subject",
        "template.variables",
        "template.isSystem",
        "template.isDefault",
        "template.enabled",
        "template.locale",
        "template.updatedBy",
        "template.timesSent",
        "template.lastSentAt",
        "template.createdAt",
        "template.updatedAt",
      ])
      .where(
        "(template.organization_id = :organizationId OR template.organization_id IS NULL)",
        { organizationId },
      );

    if (options.category) {
      qb.andWhere("template.category = :category", { category: options.category });
    }
    if (options.channel) {
      qb.andWhere("template.type = :channel", { channel: options.channel });
    }
    if (options.enabled !== undefined) {
      qb.andWhere("template.enabled = :enabled", { enabled: options.enabled });
    }

    return qb
      .orderBy("template.category", "ASC")
      .addOrderBy("template.name", "ASC")
      .getMany();
  }

  /**
   * Resolve a template by UUID id, or by its stable `template_key` (system
   * template first, then the org's override), for the detail/preview view.
   */
  async findByIdOrKey(
    idOrKey: string,
    organizationId: string,
  ): Promise<NotificationTemplateEntity | null> {
    const uuidRe =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (uuidRe.test(idOrKey)) {
      const byId = await this.repository.findOne({ where: { id: idOrKey } });
      if (byId) return byId;
    }

    return this.repository
      .createQueryBuilder("template")
      .where("template.template_key = :idOrKey", { idOrKey })
      .andWhere(
        "(template.organization_id = :organizationId OR template.organization_id IS NULL)",
        { organizationId },
      )
      // Prefer the org's own override over the system default.
      .orderBy("template.organization_id", "DESC", "NULLS LAST")
      .getOne();
  }

  async create(
    data: Partial<NotificationTemplateEntity>,
  ): Promise<NotificationTemplateEntity> {
    const entity = this.repository.create(data);
    return this.repository.save(entity);
  }

  async update(
    id: string,
    data: Partial<NotificationTemplateEntity>,
  ): Promise<void> {
    await this.repository.update(id, data);
  }

  async delete(id: string): Promise<void> {
    await this.repository.delete(id);
  }
}
