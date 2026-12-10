import { Injectable } from "@nestjs/common";

/** Minimal audit-log row shape (the original AuditLog.clickhouse.ts was dead
 *  DDL with a bare-table CREATE + wrong DateTime type — removed in audit
 *  cycle 7; this inline type keeps the stub repository compiling). */
interface ClickHouseAuditLog {
  id: string;
  userId?: string;
  action: string;
  resource?: string;
  details?: Record<string, unknown>;
  timestamp?: string;
}

@Injectable()
export class ClickHouseAuditRepository {
  async insert(_log: Partial<ClickHouseAuditLog>): Promise<void> {
    // INSERT INTO audit_logs (id, user_id, action, ...) VALUES (?, ?, ?, ...)
  }

  async findByUserId(
    userId: string,
    _limit: number = 100,
  ): Promise<ClickHouseAuditLog[]> {
    // SELECT * FROM audit_logs WHERE user_id = ? ORDER BY timestamp DESC LIMIT ?
    return [];
  }

  async findByAction(
    _action: string,
    _from: Date,
    _to: Date,
  ): Promise<ClickHouseAuditLog[]> {
    // SELECT * FROM audit_logs WHERE action = ? AND timestamp BETWEEN ? AND ?
    return [];
  }

  async countByUser(_userId: string): Promise<number> {
    // SELECT count() FROM audit_logs WHERE user_id = ?
    return 0;
  }

  async getStatistics(): Promise<{ action: string; count: number }[]> {
    // SELECT action, count() as count FROM audit_logs GROUP BY action ORDER BY count DESC
    return [];
  }

  async getSuspiciousActivity(
    _userId: string,
    _hours: number = 1,
  ): Promise<number> {
    // SELECT count() FROM audit_logs
    // WHERE user_id = ? AND action = 'user.login.failed'
    // AND timestamp >= now64(3) - INTERVAL ? HOUR
    return 0;
  }
}
