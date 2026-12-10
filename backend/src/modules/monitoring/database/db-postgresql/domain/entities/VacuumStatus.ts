/**
 * VacuumStatus Domain Entity
 *
 * Represents the vacuum/autovacuum state of a PostgreSQL instance,
 * including XID wraparound risk indicators.
 */

export interface VacuumStatusProps {
  instanceId: string;
  xidAge: number;
  xidAgePct: number;
  deadTuples: number;
  workersActive: number;
  tablesNeedingVacuum: number;
  timestamp: Date;
}

export class VacuumStatus {
  readonly instanceId: string;
  readonly xidAge: number;
  readonly xidAgePct: number;
  readonly deadTuples: number;
  readonly workersActive: number;
  readonly tablesNeedingVacuum: number;
  readonly timestamp: Date;

  constructor(props: VacuumStatusProps) {
    this.instanceId = props.instanceId;
    this.xidAge = props.xidAge;
    this.xidAgePct = props.xidAgePct;
    this.deadTuples = props.deadTuples;
    this.workersActive = props.workersActive;
    this.tablesNeedingVacuum = props.tablesNeedingVacuum;
    this.timestamp = props.timestamp;
  }

  /**
   * Whether the XID age is approaching the wraparound danger threshold.
   * PostgreSQL forces single-user mode at ~2 billion transactions.
   * We warn at 80% (1.6B) to give time to address.
   */
  isXIDWraparoundWarning(): boolean {
    return this.xidAgePct >= 80;
  }

  /**
   * Whether the XID age is critically close to wraparound.
   */
  isXIDWraparoundCritical(): boolean {
    return this.xidAgePct >= 90;
  }

  /**
   * Whether there are significant dead tuples that need vacuuming.
   */
  needsVacuum(deadTupleThreshold = 100000): boolean {
    return this.deadTuples >= deadTupleThreshold;
  }
}
