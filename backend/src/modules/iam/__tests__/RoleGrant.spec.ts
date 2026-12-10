/**
 * Nobody may hand out a permission they do not hold, whether by building a
 * role or by assigning one. Custom roles carry no rank, so rank alone cannot
 * stop that.
 */
import { ForbiddenException } from "@nestjs/common";
import { RoleController } from "../presentation/controllers/Role.controller";
import { AssignRoleToUserHandler } from "../application/handlers/AssignRoleToUser.handler";
import { CreateUserHandler } from "../application/handlers/CreateUser.handler";
import { AssignRoleToUserCommand } from "../application/commands/AssignRoleToUser.command";
import { CreateUserCommand } from "../application/commands/CreateUser.command";
import { ActorContext } from "../application/dto/ActorContext";
import { GetPermissionQuery } from "../application/queries/GetPermission.query";
import { GetTenantQuery } from "../application/queries/GetTenant.query";
import { GetWorkspaceQuery } from "../application/queries/GetWorkspace.query";

const ROLE_ID = "11111111-1111-4111-8111-111111111111";
const USER_ID = "22222222-2222-4222-8222-222222222222";
const PERMISSION_ID = "33333333-3333-4333-8333-333333333333";

const developer = new ActorContext("actor", ["Developer"], "org-1", null, [
  "users:write",
]);

const roleNamed = (name: string) => ({
  getName: () => name,
  getPermissions: () => [{ getValue: () => PERMISSION_ID }],
});
const permissionRepository = {
  findById: jest.fn().mockResolvedValue({ getName: () => "audit:read" }),
};

describe("Role grants", () => {
  it("refuses to build a role from permissions the actor lacks", async () => {
    const commandBus = { execute: jest.fn() };
    const queryBus = {
      execute: jest.fn(async (query: unknown) => {
        if (query instanceof GetTenantQuery) return { workspaceId: "ws" };
        if (query instanceof GetWorkspaceQuery) {
          return { organizationId: "org-1" };
        }
        if (query instanceof GetPermissionQuery) {
          return { name: "subscription:manage" };
        }
        return undefined;
      }),
    };
    const controller = new RoleController(commandBus as any, queryBus as any);
    const req = {
      user: {
        userId: "actor",
        organizationId: "org-1",
        roles: ["Administrator"],
        permissions: ["roles:write"],
      },
    };

    await expect(
      controller.create(req, {
        name: "Backdoor",
        tenantId: "tenant",
        permissionIds: [PERMISSION_ID],
      } as any),
    ).rejects.toThrow(ForbiddenException);
    expect(commandBus.execute).not.toHaveBeenCalled();
  });

  it.each([["Ops (custom)"], ["Demo"]])(
    "refuses to assign %s when it carries a permission the actor lacks",
    async (roleName) => {
      const userRoleRepository = {
        hasRole: jest.fn().mockResolvedValue(false),
        assignRole: jest.fn(),
      };
      const handler = new (AssignRoleToUserHandler as any)(
        userRoleRepository,
        {
          findById: jest.fn().mockResolvedValue({
            getOrganizationId: () => "org-1",
            getTenantId: () => null,
          }),
        },
        { findById: jest.fn().mockResolvedValue(roleNamed(roleName)) },
        { publish: jest.fn() },
        { delete: jest.fn() },
        { log: jest.fn() },
        permissionRepository,
      );

      await expect(
        handler.execute(
          new AssignRoleToUserCommand(USER_ID, ROLE_ID, developer),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(userRoleRepository.assignRole).not.toHaveBeenCalled();
    },
  );

  it("refuses to create a user with a role the actor could not assign", async () => {
    const userRepository = { findByEmail: jest.fn(), save: jest.fn() };
    const handler = new (CreateUserHandler as any)(
      userRepository,
      { findById: jest.fn().mockResolvedValue(roleNamed("Ops")) },
      {},
      {},
      {},
      {},
      { publish: jest.fn() },
      permissionRepository,
    );

    await expect(
      handler.execute(
        new CreateUserCommand(
          "new@example.test",
          "SecureP@ssw0rd!",
          "New",
          "User",
          "org-1",
          undefined,
          undefined,
          ROLE_ID,
          false,
          false,
          developer,
        ),
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(userRepository.save).not.toHaveBeenCalled();
  });
});
