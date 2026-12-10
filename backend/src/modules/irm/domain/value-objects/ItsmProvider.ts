/** External ITSM systems IRM can sync incidents with. */
export enum ItsmProvider {
  SERVICENOW = "servicenow",
  JIRA = "jira",
}

/** Direction of the incident ↔ ticket synchronisation. */
export enum ItsmSyncDirection {
  OUTBOUND = "outbound",
  INBOUND = "inbound",
  BIDIRECTIONAL = "bidirectional",
}

/** State of a single incident ↔ ticket link. */
export enum ItsmSyncState {
  PENDING = "pending",
  SYNCED = "synced",
  FAILED = "failed",
}

const PROVIDERS = new Set<string>(Object.values(ItsmProvider));
const DIRECTIONS = new Set<string>(Object.values(ItsmSyncDirection));

export function isItsmProvider(value: string): value is ItsmProvider {
  return PROVIDERS.has(value);
}

export function isItsmSyncDirection(value: string): value is ItsmSyncDirection {
  return DIRECTIONS.has(value);
}
