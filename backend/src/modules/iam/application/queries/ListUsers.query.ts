import { ActorContext } from '../dto/ActorContext';

export class ListUsersQuery {
  constructor(
    public readonly page?: number,
    public readonly limit?: number,
    public readonly email?: string,
    public readonly organizationId?: string,
    public readonly workspaceId?: string,
    public readonly tenantId?: string,
    public readonly search?: string,
    public readonly isActive?: boolean,
    /** Authenticated caller — non-platform actors are force-scoped to their
     *  own organization/tenant regardless of the filter params passed. */
    public readonly actor?: ActorContext,
  ) {}
}
