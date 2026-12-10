import { ForbiddenException } from '@nestjs/common';
import { IPermissionRepository } from '../../domain/repositories/IPermissionRepository';
import { PermissionId } from '../../domain/value-objects/PermissionId';
import { ActorContext } from '../dto/ActorContext';

/**
 * Anti-escalation: an actor may only hand out permissions it holds itself.
 * An unknown permission id is refused as well.
 */
export async function assertCanGrantPermissions(
  actor: ActorContext,
  permissionIds: PermissionId[],
  permissionRepository: IPermissionRepository,
): Promise<void> {
  for (const permissionId of permissionIds) {
    const permission = await permissionRepository.findById(permissionId);
    if (!permission || !actor.holdsPermission(permission.getName())) {
      throw new ForbiddenException(
        'Cannot grant a role carrying permissions you do not hold',
      );
    }
  }
}
