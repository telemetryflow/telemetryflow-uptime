import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { AssignPermissionToUserHandler } from '../AssignPermissionToUser.handler';
import { AssignPermissionToUserCommand } from '../../commands/AssignPermissionToUser.command';
import { ActorContext } from '../../dto/ActorContext';

/**
 * Regression guard for the privilege-escalation fix: a direct permission grant
 * must never let an actor hand out authority it does not itself hold. Before the
 * fix the route only required users:write and passed no actor, so a Developer
 * could self-grant platform-reserved permissions (subscription:manage, region:write).
 */
describe('AssignPermissionToUserHandler — anti-escalation', () => {
  const USER_ID = '11111111-1111-1111-1111-111111111111';
  const PERMISSION_ID = '22222222-2222-2222-2222-222222222222';

  function setup(targetOrg: string | null, targetTenant: string | null, permName: string) {
    const userPermissionRepository = { assignPermission: jest.fn().mockResolvedValue(undefined) };
    const userRepository = {
      findById: jest.fn().mockResolvedValue({
        getOrganizationId: () => targetOrg,
        getTenantId: () => targetTenant,
      }),
    };
    const permissionRepository = {
      findById: jest.fn().mockResolvedValue({ getName: () => permName }),
    };
    const eventBus = { publish: jest.fn() };
    const handler = new AssignPermissionToUserHandler(
      userPermissionRepository as never,
      userRepository as never,
      permissionRepository as never,
      eventBus as never,
    );
    return { handler, userPermissionRepository, userRepository, permissionRepository, eventBus };
  }

  it('rejects granting a permission the non-platform actor does not hold', async () => {
    const { handler, userPermissionRepository } = setup('org-1', null, 'subscription:manage');
    const actor = new ActorContext(USER_ID, ['Developer'], 'org-1', null, [
      'users:write',
      'users:read',
    ]);

    await expect(
      handler.execute(new AssignPermissionToUserCommand(USER_ID, PERMISSION_ID, actor)),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(userPermissionRepository.assignPermission).not.toHaveBeenCalled();
  });

  it('allows granting a permission the non-platform actor holds (same org)', async () => {
    const { handler, userPermissionRepository, eventBus } = setup('org-1', null, 'alerts:write');
    const actor = new ActorContext(USER_ID, ['Developer'], 'org-1', null, ['alerts:write']);

    await handler.execute(new AssignPermissionToUserCommand(USER_ID, PERMISSION_ID, actor));

    expect(userPermissionRepository.assignPermission).toHaveBeenCalledTimes(1);
    expect(eventBus.publish).toHaveBeenCalledTimes(1);
  });

  it('rejects targeting a user outside the actor organization', async () => {
    const { handler, userPermissionRepository } = setup('org-2', null, 'alerts:write');
    const actor = new ActorContext(USER_ID, ['Developer'], 'org-1', null, ['alerts:write']);

    await expect(
      handler.execute(new AssignPermissionToUserCommand(USER_ID, PERMISSION_ID, actor)),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(userPermissionRepository.assignPermission).not.toHaveBeenCalled();
  });

  it('rejects when the permission does not exist (non-platform actor)', async () => {
    const { handler, userRepository, permissionRepository, userPermissionRepository } = setup(
      'org-1',
      null,
      'alerts:write',
    );
    permissionRepository.findById.mockResolvedValueOnce(null);
    const actor = new ActorContext(USER_ID, ['Developer'], 'org-1', null, ['alerts:write']);

    await expect(
      handler.execute(new AssignPermissionToUserCommand(USER_ID, PERMISSION_ID, actor)),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(userRepository.findById).toHaveBeenCalled();
    expect(userPermissionRepository.assignPermission).not.toHaveBeenCalled();
  });

  it('lets a platform admin assign without holding the permission', async () => {
    const { handler, userRepository, userPermissionRepository } = setup(
      'org-1',
      null,
      'subscription:manage',
    );
    // Super Administrator, no tenant binding → platform admin → bypasses checks.
    const actor = new ActorContext(USER_ID, ['Super Administrator'], null, null, []);

    await handler.execute(new AssignPermissionToUserCommand(USER_ID, PERMISSION_ID, actor));

    expect(userRepository.findById).not.toHaveBeenCalled();
    expect(userPermissionRepository.assignPermission).toHaveBeenCalledTimes(1);
  });

  it('is backward-compatible when no actor is supplied (trusted internal caller)', async () => {
    const { handler, userRepository, userPermissionRepository } = setup('org-1', null, 'x:y');

    await handler.execute(new AssignPermissionToUserCommand(USER_ID, PERMISSION_ID));

    expect(userRepository.findById).not.toHaveBeenCalled();
    expect(userPermissionRepository.assignPermission).toHaveBeenCalledTimes(1);
  });
});
