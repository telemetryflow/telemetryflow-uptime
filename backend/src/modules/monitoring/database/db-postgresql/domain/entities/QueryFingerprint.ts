/**
 * QueryFingerprint Domain Entity
 *
 * Represents a normalized query fingerprint collected from pg_stat_statements.
 */

export interface QueryFingerprintProps {
  queryid: number;
  fingerprint: string;
  normalizedText: string;
  dbname: string;
  instanceId: string;
}

export class QueryFingerprint {
  readonly queryid: number;
  readonly fingerprint: string;
  readonly normalizedText: string;
  readonly dbname: string;
  readonly instanceId: string;

  constructor(props: QueryFingerprintProps) {
    this.queryid = props.queryid;
    this.fingerprint = props.fingerprint;
    this.normalizedText = props.normalizedText;
    this.dbname = props.dbname;
    this.instanceId = props.instanceId;
  }

  /**
   * Returns a short hash for display purposes.
   */
  get shortHash(): string {
    return this.fingerprint.substring(0, 12);
  }

  equals(other: QueryFingerprint): boolean {
    return (
      this.queryid === other.queryid &&
      this.instanceId === other.instanceId &&
      this.dbname === other.dbname
    );
  }
}
