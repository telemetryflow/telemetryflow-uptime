import { Sqlite3InstanceStatus } from "../value-objects/InstanceStatus";
import { SqliteDatabaseDiscoveredEvent } from "../events/SqliteDatabaseDiscovered.event";
import { SqliteDatabaseStaleEvent } from "../events/SqliteDatabaseStale.event";

export class Sqlite3Database {
  id: string;
  organizationId: string;
  workspaceId: string | null = null;
  name: string;
  filePath: string;
  fileSize: number = 0;
  journalMode: string = "wal";
  pageCount: number = 0;
  pageSize: number = 4096;
  utilizationPct: number = 0;
  status: Sqlite3InstanceStatus = Sqlite3InstanceStatus.UNKNOWN;
  lastSeenAt: Date | null = null;
  metadata: Record<string, unknown> = {};
  createdAt = new Date();
  updatedAt = new Date();
  deletedAt: Date | null = null;

  private domainEvents: any[] = [];

  private constructor() {}

  static register(props: RegisterSqlite3DatabaseProps): Sqlite3Database {
    const db = new Sqlite3Database();
    db.id = props.id;
    db.organizationId = props.organizationId;
    db.workspaceId = props.workspaceId ?? null;
    db.name = props.name;
    db.filePath = props.filePath;
    db.fileSize = props.fileSize ?? 0;
    db.journalMode = props.journalMode ?? "wal";
    db.pageCount = props.pageCount ?? 0;
    db.pageSize = props.pageSize ?? 4096;
    db.utilizationPct = props.utilizationPct ?? 0;
    db.status = Sqlite3InstanceStatus.UNKNOWN;
    db.metadata = props.metadata ?? {};
    db.domainEvents.push(
      new SqliteDatabaseDiscoveredEvent(
        props.id,
        props.name,
        props.organizationId,
      ),
    );
    return db;
  }

  updateStats(props: Partial<UpdateSqlite3DatabaseProps>): void {
    if (props.fileSize !== undefined) this.fileSize = props.fileSize;
    if (props.journalMode !== undefined) this.journalMode = props.journalMode;
    if (props.pageCount !== undefined) this.pageCount = props.pageCount;
    if (props.pageSize !== undefined) this.pageSize = props.pageSize;
    if (props.utilizationPct !== undefined)
      this.utilizationPct = props.utilizationPct;
    if (props.metadata !== undefined) this.metadata = props.metadata;
    this.updatedAt = new Date();
  }

  markHealthy(): void {
    this.status = Sqlite3InstanceStatus.HEALTHY;
    this.lastSeenAt = new Date();
    this.updatedAt = new Date();
  }

  markWarning(): void {
    this.status = Sqlite3InstanceStatus.WARNING;
    this.updatedAt = new Date();
  }

  markCritical(): void {
    this.status = Sqlite3InstanceStatus.CRITICAL;
    this.updatedAt = new Date();
  }

  markStale(staleThresholdMs: number = 300000): void {
    if (
      this.lastSeenAt &&
      Date.now() - this.lastSeenAt.getTime() > staleThresholdMs
    ) {
      this.status = Sqlite3InstanceStatus.UNKNOWN;
      this.updatedAt = new Date();
      this.domainEvents.push(
        new SqliteDatabaseStaleEvent(this.id, this.name, this.organizationId),
      );
    }
  }

  getDomainEvents(): any[] {
    return [...this.domainEvents];
  }

  clearDomainEvents(): void {
    this.domainEvents = [];
  }
}

export interface RegisterSqlite3DatabaseProps {
  id: string;
  name: string;
  filePath: string;
  fileSize?: number;
  journalMode?: string;
  pageCount?: number;
  pageSize?: number;
  utilizationPct?: number;
  metadata?: Record<string, unknown>;
  organizationId: string;
  workspaceId?: string;
}

export interface UpdateSqlite3DatabaseProps {
  fileSize?: number;
  journalMode?: string;
  pageCount?: number;
  pageSize?: number;
  utilizationPct?: number;
  metadata?: Record<string, unknown>;
}
