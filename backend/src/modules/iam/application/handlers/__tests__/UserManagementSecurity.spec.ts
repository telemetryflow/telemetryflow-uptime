import { ForbiddenException, BadRequestException } from '@nestjs/common';
import { CreateUserHandler } from '../CreateUser.handler';
import { CreateUserCommand } from '../../commands/CreateUser.command';
import { AssignRoleToUserHandler } from '../AssignRoleToUser.handler';
import { AssignRoleToUserCommand } from '../../commands/AssignRoleToUser.command';
import { RevokeRoleFromUserHandler } from '../RevokeRoleFromUser.handler';
import { RevokeRoleFromUserCommand } from '../../commands/RevokeRoleFromUser.command';
import { ListUsersHandler } from '../ListUsers.handler';
import { ListUsersQuery } from '../../queries/ListUsers.query';
import { ActorContext } from '../../dto/ActorContext';
import { RoleHierarchy } from '../../../domain/services/RoleHierarchy';

// ─── test fixtures ───────────────────────────────────────────────────────────

const ORG_A = '11111111-1111-1111-1111-111111111111';
const ORG_B = '22222222-2222-2222-2222-222222222222';
const WS_A = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
const WS_B = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
const TENANT_A1 = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
const TENANT_A2 = 'dddddddd-dddd-dddd-dddd-dddddddddddd';
const TENANT_B = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee';

const actorAdminOrgA = new ActorContext('actor-1', ['Administrator'], ORG_A, null);
const actorTenantAdminA1 = new ActorContext('actor-2', ['Administrator'], ORG_A, TENANT_A1);
const actorSuperAdmin = new ActorContext('actor-3', ['Super Administrator'], ORG_B, null);
const actorSuperHuman = new ActorContext('actor-4', ['Super Human'], null, null);
/** Platform-level role but TENANT-BOUND: tenant binding wins over role level. */
const actorSuperAdminTenantBound = new ActorContext(
  'actor-5',
  ['Super Administrator'],
  ORG_A,
  TENANT_A1,
);

const makeRole = (name: string) => ({
  getId: () => ({ getValue: () => `role-of-${name}` }),
  getName: () => name,
  // grant checks are covered in __tests__/RoleGrant.spec.ts
  getPermissions: () => [],
});
const makeWorkspace = (orgId: string) => ({ organizationId: { getValue: () => orgId } });
const makeTenant = (wsId: string) => ({ getWorkspaceId: () => ({ getValue: () => wsId }) });
const makeTargetUser = (orgId: string | null, tenantId: string | null) => ({
  getOrganizationId: () => orgId,
  getTenantId: () => tenantId,
});

// ─── RoleHierarchy ───────────────────────────────────────────────────────────

describe('RoleHierarchy (multi-tenant RBAC levels)', () => {
  it('maps seeded system roles to levels', () => {
    expect(RoleHierarchy.levelOf('Super Human')).toBe(100);
    expect(RoleHierarchy.levelOf('Super Administrator')).toBe(90);
    expect(RoleHierarchy.levelOf('Administrator')).toBe(80);
    expect(RoleHierarchy.levelOf('Developer')).toBe(60);
    expect(RoleHierarchy.levelOf('Viewer')).toBe(40);
  });

  it('treats unknown/custom roles as level 0', () => {
    expect(RoleHierarchy.levelOf('Custom Org Role')).toBe(0);
    expect(RoleHierarchy.maxLevel(['Custom Org Role'])).toBe(0);
  });

  it('computes the highest held level', () => {
    expect(RoleHierarchy.maxLevel(['Viewer', 'Administrator'])).toBe(80);
    expect(RoleHierarchy.maxLevel(['Super Human', 'Administrator'])).toBe(100);
  });

  it('only Super Administrator+ is platform level', () => {
    expect(RoleHierarchy.isPlatformLevel(RoleHierarchy.maxLevel(['Administrator']))).toBe(false);
    expect(RoleHierarchy.isPlatformLevel(RoleHierarchy.maxLevel(['Super Administrator']))).toBe(true);
    expect(RoleHierarchy.isPlatformLevel(RoleHierarchy.maxLevel(['Super Human']))).toBe(true);
  });

  it('anti-escalation: target role must not exceed the actor level', () => {
    expect(RoleHierarchy.canAssignRole(80, 'Administrator')).toBe(true);
    expect(RoleHierarchy.canAssignRole(80, 'Super Administrator')).toBe(false);
    expect(RoleHierarchy.canAssignRole(90, 'Super Human')).toBe(false);
    expect(RoleHierarchy.canAssignRole(100, 'Super Human')).toBe(true);
  });
});

// ─── ActorContext (tenant binding beats role level) ─────────────────────────

describe('ActorContext (tenant binding beats role level)', () => {
  it('platform bypass requires BOTH platform level AND no tenant binding', () => {
    // Unbound platform roles keep the bypass.
    expect(new ActorContext('a', ['Super Administrator'], null, null).isPlatformAdmin).toBe(true);
    expect(new ActorContext('a', ['Super Human'], null, null).isPlatformAdmin).toBe(true);
    // Tenant-bound platform roles are confined to their tenant.
    expect(new ActorContext('a', ['Super Administrator'], ORG_A, TENANT_A1).isPlatformAdmin).toBe(false);
    expect(new ActorContext('a', ['Super Human'], ORG_A, TENANT_A1).isPlatformAdmin).toBe(false);
    // Non-platform roles never get the bypass.
    expect(new ActorContext('a', ['Administrator'], ORG_A, null).isPlatformAdmin).toBe(false);
  });
});

// ─── CreateUserHandler ───────────────────────────────────────────────────────

describe('CreateUserHandler (tenant scope + anti-escalation)', () => {
  let handler: CreateUserHandler;
  let saveMock: jest.Mock;
  let assignRoleMock: jest.Mock;

  const build = (overrides: {
    roleByName?: string;
    workspaceOrg?: string;
    tenantWs?: string;
  } = {}) => {
    saveMock = jest.fn();
    assignRoleMock = jest.fn();
    const viewer = makeRole('Viewer');
    const explicitRole = overrides.roleByName ? makeRole(overrides.roleByName) : null;
    const workspaceRepo = {
      findById: jest.fn(async (id: any) =>
        String(id.getValue ? id.getValue() : id) === WS_A
          ? makeWorkspace(overrides.workspaceOrg ?? ORG_A)
          : makeWorkspace(overrides.workspaceOrg ?? ORG_B),
      ),
    };
    const tenantRepo = {
      findById: jest.fn(async (id: any) => {
        const v = String(id.getValue ? id.getValue() : id);
        if (v === TENANT_A1) return makeTenant(WS_A);
        if (v === TENANT_A2) return makeTenant(WS_A);
        return makeTenant(overrides.tenantWs ?? WS_B);
      }),
    };
    handler = new CreateUserHandler(
      { findByEmail: async () => null, save: saveMock } as any,
      {
        findById: jest.fn(async () => explicitRole),
        findByName: jest.fn(async () => viewer),
      } as any,
      { assignRole: assignRoleMock } as any,
      { findById: async () => ({}) } as any,
      workspaceRepo as any,
      tenantRepo as any,
      { publish: jest.fn() } as any,
      {} as any,
    );
    return handler;
  };

  const makeCommand = (o: Partial<Record<string, unknown>> = {}, actor?: ActorContext) =>
    new CreateUserCommand(
      (o.email as string) ?? 'new.user@telemetryflow.id',
      'Password123!',
      (o.firstName as string) ?? 'New',
      (o.lastName as string) ?? 'User',
      o.organizationId as string | undefined,
      o.workspaceId as string | undefined,
      o.tenantId as string | undefined,
      o.roleId as string | undefined,
      false,
      false,
      actor,
    );

  it('org admin can create a same-org Administrator (the per-tenant admin flow)', async () => {
    build({ roleByName: 'Administrator' });
    const res = await handler.execute(
      makeCommand({ organizationId: ORG_A, roleId: 'role-x' }, actorAdminOrgA),
    );
    expect(res.userId).toBeDefined();
    expect(saveMock).toHaveBeenCalledTimes(1);
    expect(assignRoleMock).toHaveBeenCalledTimes(1);
  });

  it('org admin omitting organizationId defaults the user into their own org', async () => {
    build();
    await handler.execute(makeCommand({}, actorAdminOrgA));
    const savedUser = saveMock.mock.calls[0][0];
    expect(savedUser.getOrganizationId()).toBe(ORG_A);
  });

  it('FORBIDS an org admin from assigning a Super Administrator role', async () => {
    build({ roleByName: 'Super Administrator' });
    await expect(
      handler.execute(makeCommand({ organizationId: ORG_A, roleId: 'role-x' }, actorAdminOrgA),
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('FORBIDS an org admin from creating a user in another organization', async () => {
    build();
    await expect(
      handler.execute(makeCommand({ organizationId: ORG_B }, actorAdminOrgA)),
    ).rejects.toThrow(ForbiddenException);
  });

  it('rejects a workspace from another organization (org-workspace consistency)', async () => {
    build({ workspaceOrg: ORG_B });
    await expect(
      handler.execute(
        makeCommand({ organizationId: ORG_A, workspaceId: WS_B }, actorAdminOrgA),
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('FORBIDS an org admin from using a tenant whose workspace is in another org', async () => {
    build({ tenantWs: WS_B });
    await expect(
      handler.execute(
        makeCommand({ organizationId: ORG_A, tenantId: TENANT_B }, actorAdminOrgA),
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('FORBIDS a tenant-scoped admin from creating users in another tenant (same org)', async () => {
    build();
    await expect(
      handler.execute(
        makeCommand({ organizationId: ORG_A, tenantId: TENANT_A2 }, actorTenantAdminA1),
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('allows a tenant-scoped admin to create users in their own tenant', async () => {
    build();
    const res = await handler.execute(
      makeCommand({ organizationId: ORG_A, tenantId: TENANT_A1 }, actorTenantAdminA1),
    );
    expect(res.userId).toBeDefined();
  });

  it('tenant-scoped admin creating without tenantId INHERITS their tenant (never org-wide)', async () => {
    build();
    await handler.execute(makeCommand({}, actorTenantAdminA1));
    const savedUser = saveMock.mock.calls[0][0];
    expect(savedUser.getTenantId()).toBe(TENANT_A1);
    expect(savedUser.getOrganizationId()).toBe(ORG_A);
  });

  it('tenant-bound Super Administrator is CONFINED to their tenant (binding beats level)', async () => {
    build();
    // Another tenant in the same org — still forbidden.
    await expect(
      handler.execute(
        makeCommand({ organizationId: ORG_A, tenantId: TENANT_A2 }, actorSuperAdminTenantBound),
      ),
    ).rejects.toThrow(ForbiddenException);
    // Another organization — forbidden.
    await expect(
      handler.execute(makeCommand({ organizationId: ORG_B }, actorSuperAdminTenantBound)),
    ).rejects.toThrow(ForbiddenException);
    // Their own tenant — allowed, and inherits the tenant when omitted.
    const res = await handler.execute(makeCommand({}, actorSuperAdminTenantBound));
    expect(res.userId).toBeDefined();
    const savedUser = saveMock.mock.calls[0][0];
    expect(savedUser.getTenantId()).toBe(TENANT_A1);
  });

  it('unbound Super Administrator keeps the cross-org platform bypass', async () => {
    build();
    const res = await handler.execute(
      makeCommand({ organizationId: ORG_A, tenantId: TENANT_A1 }, actorSuperAdmin),
    );
    expect(res.userId).toBeDefined();
  });

  it('Super Administrator may create users cross-org (platform bypass)', async () => {
    build({ roleByName: 'Administrator' });
    const res = await handler.execute(
      makeCommand({ organizationId: ORG_A, roleId: 'role-x' }, actorSuperAdmin),
    );
    expect(res.userId).toBeDefined();
  });

  it('FORBIDS even a Super Administrator from minting a Super Human', async () => {
    build({ roleByName: 'Super Human' });
    await expect(
      handler.execute(makeCommand({ roleId: 'role-x' }, actorSuperAdmin)),
    ).rejects.toThrow(ForbiddenException);
  });

  it('Super Human can create Super Administrators (internal top tier)', async () => {
    build({ roleByName: 'Super Administrator' });
    const res = await handler.execute(
      makeCommand({ organizationId: ORG_B, roleId: 'role-x' }, actorSuperHuman),
    );
    expect(res.userId).toBeDefined();
  });
});

// ─── AssignRoleToUserHandler ─────────────────────────────────────────────────

describe('AssignRoleToUserHandler (tenant scope + anti-escalation)', () => {
  let handler: AssignRoleToUserHandler;
  let assignRoleMock: jest.Mock;

  const build = (target: any, role: any) => {
    assignRoleMock = jest.fn();
    handler = new AssignRoleToUserHandler(
      { hasRole: async () => false, assignRole: assignRoleMock } as any,
      { findById: async () => target } as any,
      { findById: async () => role } as any,
      { publish: jest.fn() } as any,
      { delete: jest.fn() } as any,
      { log: jest.fn() } as any,
      {} as any,
    );
  };

  it('org admin can assign Administrator to a same-org user', async () => {
    build(makeTargetUser(ORG_A, null), makeRole('Administrator'));
    await handler.execute(
      new AssignRoleToUserCommand('user-1', 'role-1', actorAdminOrgA),
    );
    expect(assignRoleMock).toHaveBeenCalledTimes(1);
  });

  it('FORBIDS assigning a role above the actor level', async () => {
    build(makeTargetUser(ORG_A, null), makeRole('Super Administrator'));
    await expect(
      handler.execute(new AssignRoleToUserCommand('user-1', 'role-1', actorAdminOrgA)),
    ).rejects.toThrow(ForbiddenException);
  });

  it('FORBIDS assigning a role to a user in another organization', async () => {
    build(makeTargetUser(ORG_B, null), makeRole('Administrator'));
    await expect(
      handler.execute(new AssignRoleToUserCommand('user-1', 'role-1', actorAdminOrgA)),
    ).rejects.toThrow(ForbiddenException);
  });

  it('FORBIDS a tenant-scoped admin from managing a user in another tenant', async () => {
    build(makeTargetUser(ORG_A, TENANT_A2), makeRole('Administrator'));
    await expect(
      handler.execute(new AssignRoleToUserCommand('user-1', 'role-1', actorTenantAdminA1)),
    ).rejects.toThrow(ForbiddenException);
  });

  it('Super Administrator bypasses scope checks', async () => {
    build(makeTargetUser(ORG_A, null), makeRole('Administrator'));
    await handler.execute(
      new AssignRoleToUserCommand('user-1', 'role-1', actorSuperAdmin),
    );
    expect(assignRoleMock).toHaveBeenCalledTimes(1);
  });

  it('tenant-bound Super Administrator is confined to their own tenant', async () => {
    // Target user in another tenant of the same org — forbidden.
    build(makeTargetUser(ORG_A, TENANT_A2), makeRole('Administrator'));
    await expect(
      handler.execute(
        new AssignRoleToUserCommand('user-1', 'role-1', actorSuperAdminTenantBound),
      ),
    ).rejects.toThrow(ForbiddenException);
    // Target user in their own tenant — allowed.
    build(makeTargetUser(ORG_A, TENANT_A1), makeRole('Administrator'));
    await handler.execute(
      new AssignRoleToUserCommand('user-1', 'role-1', actorSuperAdminTenantBound),
    );
    expect(assignRoleMock).toHaveBeenCalledTimes(1);
  });
});

// ─── RevokeRoleFromUserHandler ───────────────────────────────────────────────

describe('RevokeRoleFromUserHandler (tenant scope + anti-escalation)', () => {
  let handler: RevokeRoleFromUserHandler;
  let revokeRoleMock: jest.Mock;

  const build = (target: any, role: any) => {
    revokeRoleMock = jest.fn();
    handler = new RevokeRoleFromUserHandler(
      { hasRole: async () => true, revokeRole: revokeRoleMock } as any,
      { findById: async () => target } as any,
      { findById: async () => role } as any,
      { publish: jest.fn() } as any,
      { delete: jest.fn() } as any,
      { log: jest.fn() } as any,
    );
  };

  it('org admin can revoke a Viewer role from a same-org user', async () => {
    build(makeTargetUser(ORG_A, null), makeRole('Viewer'));
    await handler.execute(
      new RevokeRoleFromUserCommand('user-1', 'role-1', actorAdminOrgA),
    );
    expect(revokeRoleMock).toHaveBeenCalledTimes(1);
  });

  it('FORBIDS revoking a role above the actor level', async () => {
    build(makeTargetUser(ORG_A, null), makeRole('Super Administrator'));
    await expect(
      handler.execute(new RevokeRoleFromUserCommand('user-1', 'role-1', actorAdminOrgA)),
    ).rejects.toThrow(ForbiddenException);
  });

  it('FORBIDS revoking a role from a user in another organization', async () => {
    build(makeTargetUser(ORG_B, null), makeRole('Viewer'));
    await expect(
      handler.execute(new RevokeRoleFromUserCommand('user-1', 'role-1', actorAdminOrgA)),
    ).rejects.toThrow(ForbiddenException);
  });
});

// ─── ListUsersHandler ────────────────────────────────────────────────────────

describe('ListUsersHandler (forced scope)', () => {
  const buildQb = () => {
    const qb: any = {
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getManyAndCount: jest.fn().mockResolvedValue([[], 0]),
    };
    return qb;
  };

  const build = () => {
    const qb = buildQb();
    const repo: any = { createQueryBuilder: jest.fn().mockReturnValue(qb) };
    return { handler: new ListUsersHandler(repo), qb };
  };

  it('forces the org filter to the actor org even when another org is requested', async () => {
    const { handler, qb } = build();
    await handler.execute(
      new ListUsersQuery(1, 20, undefined, ORG_B, undefined, undefined, undefined, undefined, actorAdminOrgA),
    );
    const orgCall = qb.andWhere.mock.calls.find(
      (c: any[]) => c[0] === 'user.organization_id = :organizationId',
    );
    expect(orgCall).toBeDefined();
    expect(orgCall![1]).toEqual({ organizationId: ORG_A });
  });

  it('forces the tenant filter for a tenant-scoped actor', async () => {
    const { handler, qb } = build();
    await handler.execute(
      new ListUsersQuery(1, 20, undefined, ORG_A, undefined, TENANT_A2, undefined, undefined, actorTenantAdminA1),
    );
    const tenantCall = qb.andWhere.mock.calls.find(
      (c: any[]) => c[0] === 'user.tenant_id = :tenantId',
    );
    expect(tenantCall).toBeDefined();
    expect(tenantCall![1]).toEqual({ tenantId: TENANT_A1 });
  });

  it('forces the tenant filter for a tenant-BOUND Super Administrator too', async () => {
    const { handler, qb } = build();
    await handler.execute(
      new ListUsersQuery(1, 20, undefined, ORG_A, undefined, TENANT_A2, undefined, undefined, actorSuperAdminTenantBound),
    );
    const tenantCall = qb.andWhere.mock.calls.find(
      (c: any[]) => c[0] === 'user.tenant_id = :tenantId',
    );
    expect(tenantCall).toBeDefined();
    expect(tenantCall![1]).toEqual({ tenantId: TENANT_A1 });
  });

  it('platform admins keep their requested filters', async () => {
    const { handler, qb } = build();
    await handler.execute(
      new ListUsersQuery(1, 20, undefined, ORG_A, undefined, undefined, undefined, undefined, actorSuperAdmin),
    );
    const orgCall = qb.andWhere.mock.calls.find(
      (c: any[]) => c[0] === 'user.organization_id = :organizationId',
    );
    expect(orgCall![1]).toEqual({ organizationId: ORG_A });
  });

  it('returns an empty page for a non-platform actor with no organization', async () => {
    const { handler, qb } = build();
    const actorNoOrg = new ActorContext('actor-x', ['Administrator'], null, null);
    const res = await handler.execute(
      new ListUsersQuery(1, 20, undefined, ORG_B, undefined, undefined, undefined, undefined, actorNoOrg),
    );
    expect(res).toEqual({ data: [], total: 0, page: 1, limit: 20, totalPages: 0 });
    expect(qb.getManyAndCount).not.toHaveBeenCalled();
  });
});
