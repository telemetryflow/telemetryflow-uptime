import { ActorContext } from '../dto/ActorContext';

export class RevokePermissionFromUserCommand {
  constructor(
    public readonly userId: string,
    public readonly permissionId: string,
    /** Authenticated actor — enforces tenant scope + anti-escalation. */
    public readonly actor?: ActorContext,
  ) {}
}
