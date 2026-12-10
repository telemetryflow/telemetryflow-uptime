/**
 * TableStats Domain Entity
 *
 * Represents table-level statistics for a PostgreSQL table including
 * bloat, scan patterns, and vacuum/analyze history.
 */

export interface TableStatsProps {
  instanceId: string;
  dbname: string;
  schemaname: string;
  tablename: string;
  liveTup: number;
  deadTup: number;
  bloatPct: number;
  seqScan: number;
  idxScan: number;
  lastVacuum: Date | null;
  lastAutovacuum: Date | null;
  lastAnalyze: Date | null;
  lastAutoanalyze: Date | null;
  timestamp: Date;
}

export class TableStats {
  readonly instanceId: string;
  readonly dbname: string;
  readonly schemaname: string;
  readonly tablename: string;
  readonly liveTup: number;
  readonly deadTup: number;
  readonly bloatPct: number;
  readonly seqScan: number;
  readonly idxScan: number;
  readonly lastVacuum: Date | null;
  readonly lastAutovacuum: Date | null;
  readonly lastAnalyze: Date | null;
  readonly lastAutoanalyze: Date | null;
  readonly timestamp: Date;

  constructor(props: TableStatsProps) {
    this.instanceId = props.instanceId;
    this.dbname = props.dbname;
    this.schemaname = props.schemaname;
    this.tablename = props.tablename;
    this.liveTup = props.liveTup;
    this.deadTup = props.deadTup;
    this.bloatPct = props.bloatPct;
    this.seqScan = props.seqScan;
    this.idxScan = props.idxScan;
    this.lastVacuum = props.lastVacuum;
    this.lastAutovacuum = props.lastAutovacuum;
    this.lastAnalyze = props.lastAnalyze;
    this.lastAutoanalyze = props.lastAutoanalyze;
    this.timestamp = props.timestamp;
  }

  /**
   * Full qualified table name: schema.tablename
   */
  get qualifiedName(): string {
    return `${this.schemaname}.${this.tablename}`;
  }

  /**
   * Dead tuple ratio (0..1).
   */
  get deadTupleRatio(): number {
    const total = this.liveTup + this.deadTup;
    return total === 0 ? 0 : this.deadTup / total;
  }

  /**
   * Ratio of sequential scans to total scans.
   * High ratio may indicate missing indexes.
   */
  get seqScanRatio(): number {
    const total = this.seqScan + this.idxScan;
    return total === 0 ? 0 : this.seqScan / total;
  }

  /**
   * Whether bloat exceeds the given threshold percentage.
   */
  isBloated(thresholdPct = 50): boolean {
    return this.bloatPct >= thresholdPct;
  }

  /**
   * Whether the table has never been vacuumed.
   */
  get neverVacuumed(): boolean {
    return this.lastVacuum === null && this.lastAutovacuum === null;
  }
}
