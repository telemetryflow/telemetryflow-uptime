import { ActorContext } from '../dto/ActorContext';

export class RevokeRoleFromUserCommand {
  constructor(
    public readonly userId: string,
    public readonly roleId: string,
    /** Authenticated actor — enforces tenant scope + anti-escalation. */
    public readonly actor?: ActorContext,
  ) {}
}
