import { NotFoundException } from '@nestjs/common';
import { Group } from '../../domain/aggregates/Group';

/**
 * IDOR guard for group access. A non-platform caller may only read/modify a
 * group that belongs to their own organization; anything else (including a
 * null-org/global group, fail-closed) throws 404 so the resource's existence
 * is not disclosed. Platform-level admins bypass the scope.
 */
export function assertGroupInOrg(
  group: Group,
  requesterOrgId: string | undefined,
  isPlatformAdmin: boolean,
): void {
  if (isPlatformAdmin) return;
  if (group.getOrganizationId()?.getValue() !== requesterOrgId) {
    throw new NotFoundException('Group not found');
  }
}
