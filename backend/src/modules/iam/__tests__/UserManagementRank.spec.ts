/**
 * `users:write` says what an actor may do, not to whom. Taking over an account
 * (password, deactivate, delete) needs an actor who outranks the target.
 */
import { ForbiddenException, NotFoundException } from "@nestjs/common";
import { UserController } from "../presentation/controllers/User.controller";
import { GetUserHandler } from "../application/handlers/GetUser.handler";
import { GetUserQuery } from "../application/queries/GetUser.query";
import { GetUserRolesQuery } from "../application/queries/GetUserRoles.query";
import { GetUserPermissionsQuery } from "../application/queries/GetUserPermissions.query";
import { GetPermissionQuery } from "../application/queries/GetPermission.query";

interface Target {
  roles?: Array<{ name: string; permissions?: string[] }>;
  directPermissions?: string[];
}

const build = (target: Target) => {
  const commandBus = { execute: jest.fn() };
  const queryBus = {
    execute: jest.fn(async (query: unknown) => {
      if (query instanceof GetUserRolesQuery) {
        return (target.roles ?? []).map((role) => ({
          name: role.name,
          permissions: role.permissions ?? [],
        }));
      }
      if (query instanceof GetUserPermissionsQuery) {
        return (target.directPermissions ?? []).map((name) => ({ name }));
      }
      if (query instanceof GetPermissionQuery) return { name: query.id };
      return {};
    }),
  };
  const controller = new UserController(commandBus as any, queryBus as any);
  return { controller, commandBus };
};

const actor = (role: string, permissions: string[] = ["users:write"]) => ({
  user: {
    userId: "actor",
    organizationId: "org-1",
    roles: [role],
    permissions,
  },
});

const takeovers: Array<[string, (c: UserController, req: any) => Promise<unknown>]> = [
  ["password reset", (c, req) => c.changePassword(req, "target", { password: "x" } as any)],
  ["update", (c, req) => c.update(req, "target", {} as any)],
  ["delete", (c, req) => c.delete(req, "target")],
  ["activate", (c, req) => c.activate(req, "target")],
  ["deactivate", (c, req) => c.deactivate(req, "target")],
  ["role assignment", (c, req) => c.assignRole(req, "target", { roleId: "r" } as any)],
  ["role revocation", (c, req) => c.revokeRole(req, "target", "r")],
];

describe("User management rank", () => {
  it.each(takeovers)(
    "Developer cannot %s a Super Administrator",
    async (_name, call) => {
      const { controller, commandBus } = build({
        roles: [{ name: "Super Administrator" }],
      });

      await expect(call(controller, actor("Developer"))).rejects.toThrow(
        ForbiddenException,
      );
      expect(commandBus.execute).not.toHaveBeenCalled();
    },
  );

  it("an Administrator cannot reset a peer Administrator's password", async () => {
    const { controller } = build({ roles: [{ name: "Administrator" }] });

    await expect(
      controller.changePassword(actor("Administrator"), "target", {
        password: "x",
      } as any),
    ).rejects.toThrow(ForbiddenException);
  });

  it.each([
    ["a custom role", { roles: [{ name: "Ops", permissions: ["audit:read"] }] }],
    ["a direct grant", { directPermissions: ["audit:read"] }],
  ])(
    "refuses a target holding a permission the actor lacks through %s",
    async (_name, target) => {
      const { controller } = build(target as Target);

      await expect(
        controller.changePassword(actor("Developer"), "target", {
          password: "x",
        } as any),
      ).rejects.toThrow(ForbiddenException);
    },
  );

  it.each([
    ["Administrator", "Developer"],
    ["Developer", "Viewer"],
    ["Super Administrator", "Super Administrator"],
  ])("%s can still reset a %s", async (actorRole, targetRole) => {
    const { controller, commandBus } = build({ roles: [{ name: targetRole }] });

    await controller.changePassword(actor(actorRole), "target", {
      password: "x",
    } as any);

    expect(commandBus.execute).toHaveBeenCalledTimes(1);
  });

  it("lets a user manage their own account", async () => {
    const { controller, commandBus } = build({
      roles: [{ name: "Developer" }],
    });

    await controller.update(actor("Developer"), "actor", {} as any);

    expect(commandBus.execute).toHaveBeenCalledTimes(1);
  });
});

describe("GetUser organization scope", () => {
  const handlerFor = (organizationId: string | null) =>
    new GetUserHandler({
      findById: jest.fn().mockResolvedValue({
        getOrganizationId: () => organizationId,
      }),
    } as any);
  const userId = "11111111-1111-4111-8111-111111111111";

  it.each([
    ["the caller has no organization", null, "org-2"],
    ["the target has no organization", "org-1", null],
  ])("hides the user when %s", async (_name, callerOrg, targetOrg) => {
    await expect(
      handlerFor(targetOrg).execute(
        new GetUserQuery(userId, callerOrg as any, false),
      ),
    ).rejects.toThrow(NotFoundException);
  });
});
