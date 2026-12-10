export const INCIDENT_LOOKUP_PORT = Symbol("INCIDENT_LOOKUP_PORT");

/**
 * Read-only lookup into the IRM incident store, kept as a domain PORT so the
 * flare module stays decoupled from the paid IRM module (no IRM aggregate/service
 * import). The infrastructure adapter resolves it against `irm_incidents`.
 */
export interface IIncidentLookupPort {
  /**
   * The id of an OPEN (non-resolved, not soft-deleted) incident in `organizationId`
   * whose id or correlation_key equals `incidentRef`; otherwise null. Always
   * organization-scoped — a ref that belongs to another org never matches.
   */
  findOpenIncidentId(
    organizationId: string,
    incidentRef: string,
  ): Promise<string | null>;
}
