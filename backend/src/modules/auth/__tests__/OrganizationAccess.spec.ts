/**
 * Organization routes: moving a user between organizations is a platform
 * operation, reads need a permission, and hidden accounts stay hidden.
 */
import { ForbiddenException } from "@nestjs/common";
import { OrganizationController } from "../controllers/organization.controller";
import { OrganizationService } from "../services/organization.service";
import { PERMISSIONS_KEY } from "../decorators/permissions.decorator";

const request = (role: string) => ({
  user: { userId: "actor", roles: [role], organizationId: "org-1" },
  ip: "127.0.0.1",
  headers: {},
});

const build = () => {
  const organizationService = { addUserToOrganization: jest.fn() };
  const controller = new OrganizationController(
    organizationService as any,
    {} as any,
    {} as any,
    { logAuth: jest.fn() } as any,
  );
  return { controller, organizationService };
};

const dto = { userId: "victim", role: "viewer" } as any;

describe("Organization access", () => {
  it("does not let an organization Administrator move a user in", async () => {
    const { controller, organizationService } = build();

    await expect(
      controller.addUserToOrganization("org-1", dto, request("Administrator")),
    ).rejects.toThrow(ForbiddenException);
    expect(organizationService.addUserToOrganization).not.toHaveBeenCalled();
  });

  it("still lets a platform role add a user", async () => {
    const { controller, organizationService } = build();

    await controller.addUserToOrganization(
      "org-1",
      dto,
      request("Super Administrator"),
    );

    expect(organizationService.addUserToOrganization).toHaveBeenCalled();
  });

  it.each([
    ["getOrganization", "organization:read"],
    ["getOrganizationUsers", "users:read"],
    ["getOrganizationAdministrators", "users:read"],
    ["getOrganizationApiKeys", "api-keys:read"],
  ])("%s requires %s", (method, permission) => {
    expect(
      Reflect.getMetadata(
        PERMISSIONS_KEY,
        (OrganizationController.prototype as any)[method],
      ),
    ).toEqual([permission]);
  });

  it.each([["getOrganizationUsers"], ["getOrganizationAdministrators"]])(
    "%s never returns hidden accounts",
    async (method) => {
      const userRepository = { find: jest.fn().mockResolvedValue([]) };
      const service = Object.create(OrganizationService.prototype);
      service.userRepository = userRepository;

      await service[method]("org-1");

      expect(userRepository.find.mock.calls[0][0].where).toMatchObject({
        organization_id: "org-1",
        is_hidden: false,
      });
    },
  );
});
