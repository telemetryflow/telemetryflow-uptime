import { TenantContext } from "@/modules/query/domain/value-objects";

/**
 * GetIssueEventsQuery — spec §11.1 GET /errors/issues/{id}/events
 * and GET /errors/issues/{id}/events/{event_id} (when eventId is set).
 */
export class GetIssueEventsQuery {
  constructor(
    public readonly tenantContext: TenantContext,
    public readonly issueId: string,
    public readonly from?: string,
    public readonly to?: string,
    public readonly limit = 50,
    public readonly offset = 0,
    public readonly eventId?: string,
  ) {}
}
