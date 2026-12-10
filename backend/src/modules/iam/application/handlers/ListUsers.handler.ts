import { QueryHandler, IQueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ListUsersQuery } from '../queries/ListUsers.query';
import { UserEntity } from '../../infrastructure/persistence/entities/User.entity';
import { UserResponseDto } from '../dto/UserResponse.dto';

export interface ListUsersResult {
  data: UserResponseDto[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

@QueryHandler(ListUsersQuery)
export class ListUsersHandler implements IQueryHandler<ListUsersQuery> {
  constructor(
    @InjectRepository(UserEntity)
    private readonly repo: Repository<UserEntity>,
  ) {}

  async execute(query: ListUsersQuery): Promise<ListUsersResult> {
    const page = Math.max(1, query.page ?? 1);
    const limit = Math.min(100, Math.max(1, query.limit ?? 20));
    const offset = (page - 1) * limit;

    // Multi-tenant scope: non-platform callers are force-scoped to their own
    // organization (and own tenant when tenant-scoped) — filter params that
    // point elsewhere are overridden, never trusted.
    let organizationId = query.organizationId;
    let tenantId = query.tenantId;
    const actor = query.actor;
    if (actor && !actor.isPlatformAdmin) {
      organizationId = actor.organizationId ?? undefined;
      tenantId = actor.tenantId ?? tenantId;
      if (!organizationId) {
        // Degenerate case: a non-platform caller with no organization sees no users.
        return { data: [], total: 0, page, limit, totalPages: 0 };
      }
    }

    const qb = this.repo.createQueryBuilder('user').where('user.deletedAt IS NULL');

    // Hidden internal accounts (Super Human) never appear in data rows.
    // Exact email lookup is still allowed for internal administration.
    if (!query.email) {
      qb.andWhere('user.is_hidden = :notHidden', { notHidden: false });
    }

    if (query.email) {
      qb.andWhere('user.email = :email', { email: query.email });
    }
    if (organizationId) {
      qb.andWhere('user.organization_id = :organizationId', { organizationId });
    }
    if (tenantId) {
      qb.andWhere('user.tenant_id = :tenantId', { tenantId });
    }
    if (query.isActive !== undefined) {
      qb.andWhere('user.isActive = :isActive', { isActive: query.isActive });
    }
    if (query.search) {
      qb.andWhere(
        '(LOWER(user.email) LIKE :search OR LOWER(user.firstName) LIKE :search OR LOWER(user.lastName) LIKE :search)',
        { search: `%${query.search.toLowerCase()}%` },
      );
    }

    qb.orderBy('user.createdAt', 'DESC').skip(offset).take(limit);

    const [users, total] = await qb.getManyAndCount();

    return {
      data: users.map((u) => ({
        id: u.id,
        email: u.email,
        firstName: u.firstName,
        lastName: u.lastName,
        avatar: u.avatar,
        mfaEnabled: u.mfa_enabled,
        isActive: u.isActive,
        emailVerified: u.emailVerified,
        organizationId: u.organization_id ?? undefined,
        tenantId: u.tenant_id ?? undefined,
        createdAt: u.createdAt,
      })),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }
}
