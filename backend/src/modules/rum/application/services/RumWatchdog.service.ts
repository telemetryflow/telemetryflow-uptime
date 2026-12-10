import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventBus } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ClickHouseService } from '@/shared/clickhouse/clickhouse.service';
import { AlertTriggeredEvent } from '@/modules/alerting/domain/events/AlertTriggered.event';
import { RumAppEntity } from '../../infrastructure/entities/RumApp.entity';

/**
 * RUM Wave 8 — Watchdog / monitors.
 *
 * Scheduled anomaly detection over the ClickHouse `rum_*` tables, org-scoped, for
 * every ACTIVE `rum_apps` row. On breach it raises an alert by publishing the
 * existing {@link AlertTriggeredEvent} on the CQRS EventBus — the very same
 * mechanism the alerting scheduler and Cardinality Wave-6 budget guard use — so
 * breaches surface in Operations / `/operations/alerts` and drive IRM auto-RCA.
 * No new alerting primitive is invented here.
 *
 * Threshold-based v1 (per the Wave-8 plan) with three checks per app:
 *   1. `rum:error_rate`  — JS error-rate spike (abs threshold OR relative jump vs prior window)
 *   2. `rum:p75_lcp`     — Core Web Vitals regression (p75 LCP/INP/CLS crossing thresholds)
 *   3. `rum:no_data`     — traffic drop / no-data (stale ingest OR sharp view-volume drop)
 *
 * ClickHouse discipline (backend/CLAUDE.md):
 *   - Every table reference is `${db}.` prefixed.
 *   - Windows use now64(3) (never now(), which prunes to 0 rows).
 *   - Staleness uses dateDiff on DateTime64 columns (no toUnixTimestamp on DateTime64).
 *   - All values are bound via query_params (no string interpolation of inputs).
 *   - Org is resolved server-side from the rum_apps row — never from client input.
 */
@Injectable()
export class RumWatchdogService {
  private readonly logger = new Logger(RumWatchdogService.name);
  private readonly db = process.env.CLICKHOUSE_DB || 'telemetryflow_db';

  // Rolling window + thresholds (env-configurable, sane defaults).
  private readonly windowMinutes: number;
  private readonly minSessions: number;
  private readonly minViews: number;
  private readonly errorRatePct: number; // absolute breach on % sessions-with-error
  private readonly errorRateMult: number; // relative jump vs prior window
  private readonly lcpP75Ms: number;
  private readonly inpP75Ms: number;
  private readonly clsP75: number;
  private readonly trafficDropPct: number;
  private readonly cooldownMs: number;

  // In-memory per-(org,app,check) cooldown so a persistent breach is not re-fired
  // every scheduler tick (mirrors CardinalityBudgetGuard.alertCooldown).
  private readonly alertCooldown = new Map<string, number>();

  constructor(
    private readonly clickhouse: ClickHouseService,
    private readonly configService: ConfigService,
    private readonly eventBus: EventBus,
    @InjectRepository(RumAppEntity)
    private readonly rumAppRepository: Repository<RumAppEntity>,
  ) {
    this.windowMinutes = this.num('RUM_WATCHDOG_WINDOW_MINUTES', 15);
    this.minSessions = this.num('RUM_WATCHDOG_MIN_SESSIONS', 20);
    this.minViews = this.num('RUM_WATCHDOG_MIN_VIEWS', 30);
    this.errorRatePct = this.num('RUM_WATCHDOG_ERROR_RATE_PCT', 20);
    this.errorRateMult = this.num('RUM_WATCHDOG_ERROR_RATE_MULT', 3);
    this.lcpP75Ms = this.num('RUM_WATCHDOG_LCP_P75_MS', 4000);
    this.inpP75Ms = this.num('RUM_WATCHDOG_INP_P75_MS', 500);
    this.clsP75 = this.num('RUM_WATCHDOG_CLS_P75', 0.25);
    this.trafficDropPct = this.num('RUM_WATCHDOG_TRAFFIC_DROP_PCT', 70);
    this.cooldownMs = this.num('RUM_WATCHDOG_COOLDOWN_MIN', 60) * 60_000;
  }

  private num(key: string, fallback: number): number {
    const raw = this.configService.get<string | number>(key);
    if (raw === undefined || raw === null || raw === '') return fallback;
    const parsed = typeof raw === 'number' ? raw : Number(raw);
    return Number.isFinite(parsed) ? parsed : fallback;
  }

  private get client() {
    return this.clickhouse.getClient();
  }

  /**
   * Sweep every active RUM app and run all three watchdog checks. Returns a small
   * summary for the scheduler log. Errors on a single app never abort the sweep.
   */
  async runSweep(): Promise<{ apps: number; alerts: number }> {
    const apps = await this.rumAppRepository.find({
      where: { isActive: true },
      select: ['id', 'organizationId', 'name'],
    });

    let alerts = 0;
    for (const app of apps) {
      try {
        alerts += await this.checkApp(app.organizationId, app.id, app.name);
      } catch (error) {
        this.logger.warn(
          `RUM watchdog check failed (org=${app.organizationId} app=${app.id}): ` +
            `${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }
    return { apps: apps.length, alerts };
  }

  private async checkApp(
    organizationId: string,
    appId: string,
    appName: string,
  ): Promise<number> {
    let fired = 0;
    fired += (await this.checkErrorRate(organizationId, appId, appName)) ? 1 : 0;
    fired += (await this.checkVitals(organizationId, appId, appName)) ? 1 : 0;
    fired += (await this.checkTraffic(organizationId, appId, appName)) ? 1 : 0;
    return fired;
  }

  // ---------------------------------------------------------------------------
  // Check 1 — JS error-rate spike (rum:error_rate)
  // ---------------------------------------------------------------------------
  private async checkErrorRate(
    organizationId: string,
    appId: string,
    appName: string,
  ): Promise<boolean> {
    const w = this.windowMinutes;
    const w2 = this.windowMinutes * 2;
    const query = `
      SELECT
        countIf(started_at >= now64(3) - INTERVAL {w:UInt32} MINUTE) AS cur_sessions,
        countIf(started_at >= now64(3) - INTERVAL {w:UInt32} MINUTE
                AND error_count > 0) AS cur_err_sessions,
        countIf(started_at < now64(3) - INTERVAL {w:UInt32} MINUTE
                AND started_at >= now64(3) - INTERVAL {w2:UInt32} MINUTE) AS prev_sessions,
        countIf(started_at < now64(3) - INTERVAL {w:UInt32} MINUTE
                AND started_at >= now64(3) - INTERVAL {w2:UInt32} MINUTE
                AND error_count > 0) AS prev_err_sessions
      FROM ${this.db}.rum_sessions
      WHERE organization_id = {organizationId:String}
        AND app_id = {appId:String}
        AND started_at >= now64(3) - INTERVAL {w2:UInt32} MINUTE
    `;
    const rows = await this.queryRows<{
      cur_sessions: string;
      cur_err_sessions: string;
      prev_sessions: string;
      prev_err_sessions: string;
    }>(query, { organizationId, appId, w, w2 });
    const r = rows[0];
    if (!r) return false;

    const curSessions = Number(r.cur_sessions);
    const curErr = Number(r.cur_err_sessions);
    const prevSessions = Number(r.prev_sessions);
    const prevErr = Number(r.prev_err_sessions);
    if (curSessions < this.minSessions) return false;

    const curRate = (curErr / curSessions) * 100;
    const prevRate = prevSessions > 0 ? (prevErr / prevSessions) * 100 : 0;

    const absBreach = curRate >= this.errorRatePct;
    const relBreach =
      prevRate > 0 && curRate >= prevRate * this.errorRateMult && curRate >= 5;
    if (!absBreach && !relBreach) return false;

    const severity = curRate >= this.errorRatePct * 2 ? 'critical' : 'warning';
    return this.raise(
      organizationId,
      appId,
      'error_rate',
      severity,
      `RUM error-rate spike — ${appName}`,
      `Error-affected sessions ${curRate.toFixed(1)}% over the last ${w}m ` +
        `(${curErr}/${curSessions}); prior window ${prevRate.toFixed(1)}%. ` +
        (absBreach
          ? `Absolute threshold ${this.errorRatePct}% breached.`
          : `Relative jump ≥ ${this.errorRateMult}× baseline.`),
      curRate,
      absBreach ? this.errorRatePct : prevRate * this.errorRateMult,
      {
        source: 'rum',
        check: 'error_rate',
        app_id: appId,
        cur_sessions: String(curSessions),
        cur_error_sessions: String(curErr),
      },
    );
  }

  // ---------------------------------------------------------------------------
  // Check 2 — Core Web Vitals regression (rum:p75_lcp / inp / cls)
  // ---------------------------------------------------------------------------
  private async checkVitals(
    organizationId: string,
    appId: string,
    appName: string,
  ): Promise<boolean> {
    const w = this.windowMinutes;
    const query = `
      SELECT
        count() AS cur_views,
        quantileIf(0.75)(lcp_ms, lcp_ms > 0) AS p75_lcp,
        quantileIf(0.75)(inp_ms, inp_ms > 0) AS p75_inp,
        quantileIf(0.75)(cls, cls >= 0) AS p75_cls
      FROM ${this.db}.rum_views
      WHERE organization_id = {organizationId:String}
        AND app_id = {appId:String}
        AND timestamp >= now64(3) - INTERVAL {w:UInt32} MINUTE
    `;
    const rows = await this.queryRows<{
      cur_views: string;
      p75_lcp: number | null;
      p75_inp: number | null;
      p75_cls: number | null;
    }>(query, { organizationId, appId, w });
    const r = rows[0];
    if (!r) return false;

    const curViews = Number(r.cur_views);
    if (curViews < this.minViews) return false;

    const p75Lcp = Number(r.p75_lcp ?? 0);
    const p75Inp = Number(r.p75_inp ?? 0);
    const p75Cls = Number(r.p75_cls ?? 0);

    const breaches: string[] = [];
    if (p75Lcp > this.lcpP75Ms) {
      breaches.push(`p75 LCP ${Math.round(p75Lcp)}ms > ${this.lcpP75Ms}ms`);
    }
    if (p75Inp > this.inpP75Ms) {
      breaches.push(`p75 INP ${Math.round(p75Inp)}ms > ${this.inpP75Ms}ms`);
    }
    if (p75Cls > this.clsP75) {
      breaches.push(`p75 CLS ${p75Cls.toFixed(3)} > ${this.clsP75}`);
    }
    if (breaches.length === 0) return false;

    // LCP drives the primary current/threshold pair when it is the breach.
    const lcpBreached = p75Lcp > this.lcpP75Ms;
    return this.raise(
      organizationId,
      appId,
      'p75_lcp',
      'warning',
      `RUM Core Web Vitals regression — ${appName}`,
      `Core Web Vitals p75 regressed over the last ${w}m (${curViews} views): ` +
        `${breaches.join('; ')}.`,
      lcpBreached ? p75Lcp : p75Inp > this.inpP75Ms ? p75Inp : p75Cls,
      lcpBreached ? this.lcpP75Ms : p75Inp > this.inpP75Ms ? this.inpP75Ms : this.clsP75,
      {
        source: 'rum',
        check: 'vitals',
        app_id: appId,
        p75_lcp_ms: String(Math.round(p75Lcp)),
        p75_inp_ms: String(Math.round(p75Inp)),
        p75_cls: p75Cls.toFixed(3),
      },
    );
  }

  // ---------------------------------------------------------------------------
  // Check 3 — traffic drop / no-data watchdog (rum:no_data)
  // ---------------------------------------------------------------------------
  private async checkTraffic(
    organizationId: string,
    appId: string,
    appName: string,
  ): Promise<boolean> {
    const w = this.windowMinutes;
    const w2 = this.windowMinutes * 2;
    const query = `
      SELECT
        count() AS total_7d,
        dateDiff('second', max(timestamp), now64(3)) AS stale_seconds,
        countIf(timestamp >= now64(3) - INTERVAL {w:UInt32} MINUTE) AS cur_views,
        countIf(timestamp < now64(3) - INTERVAL {w:UInt32} MINUTE
                AND timestamp >= now64(3) - INTERVAL {w2:UInt32} MINUTE) AS prev_views
      FROM ${this.db}.rum_views
      WHERE organization_id = {organizationId:String}
        AND app_id = {appId:String}
        AND timestamp >= now64(3) - INTERVAL 7 DAY
    `;
    const rows = await this.queryRows<{
      total_7d: string;
      stale_seconds: number | string;
      cur_views: string;
      prev_views: string;
    }>(query, { organizationId, appId, w, w2 });
    const r = rows[0];
    if (!r) return false;

    const total7d = Number(r.total_7d);
    if (total7d === 0) return false; // app never ingested — nothing to compare against

    const staleSeconds = Number(r.stale_seconds);
    const curViews = Number(r.cur_views);
    const prevViews = Number(r.prev_views);

    // No-data: previously ingesting, but nothing for > 2 windows.
    const staleThreshold = w2 * 60;
    if (curViews === 0 && staleSeconds > staleThreshold) {
      return this.raise(
        organizationId,
        appId,
        'no_data',
        'warning',
        `RUM no-data — ${appName}`,
        `No RUM page views for ${Math.round(staleSeconds / 60)}m ` +
          `(stale > ${w2}m / 2 intervals). Last activity ${Math.round(staleSeconds / 60)}m ago.`,
        staleSeconds,
        staleThreshold,
        { source: 'rum', check: 'no_data', app_id: appId },
      );
    }

    // Traffic drop: prior window had meaningful volume, current collapsed.
    if (prevViews >= this.minViews) {
      const dropPct = ((prevViews - curViews) / prevViews) * 100;
      if (dropPct >= this.trafficDropPct) {
        return this.raise(
          organizationId,
          appId,
          'no_data',
          'warning',
          `RUM traffic drop — ${appName}`,
          `Page-view volume dropped ${dropPct.toFixed(0)}% over the last ${w}m ` +
            `(${curViews} vs prior ${prevViews}).`,
          curViews,
          Math.round(prevViews * (1 - this.trafficDropPct / 100)),
          {
            source: 'rum',
            check: 'traffic_drop',
            app_id: appId,
            cur_views: String(curViews),
            prev_views: String(prevViews),
          },
        );
      }
    }
    return false;
  }

  // ---------------------------------------------------------------------------
  // Alert emission — reuse the existing AlertTriggeredEvent on the CQRS bus.
  // ---------------------------------------------------------------------------
  private raise(
    organizationId: string,
    appId: string,
    check: string,
    severity: string,
    title: string,
    description: string,
    currentValue: number,
    threshold: number,
    labels: Record<string, string>,
  ): boolean {
    const key = `${organizationId}\u0000${appId}\u0000${check}`;
    const now = Date.now();
    const last = this.alertCooldown.get(key) ?? 0;
    if (now - last < this.cooldownMs) return false;
    this.alertCooldown.set(key, now);

    try {
      this.eventBus.publish(
        new AlertTriggeredEvent(
          `rum-watchdog:${check}:${appId}`,
          `rum-watchdog:${organizationId}:${appId}:${check}:${now}`,
          organizationId,
          severity,
          title,
          description,
          Number.isFinite(currentValue) ? currentValue : 0,
          Number.isFinite(threshold) ? threshold : 0,
          labels,
        ),
      );
      this.logger.log(
        `RUM watchdog alert (${severity}) org=${organizationId} app=${appId} check=${check}: ${title}`,
      );
      return true;
    } catch (error) {
      this.logger.warn(
        `Failed to publish RUM watchdog alert: ${error instanceof Error ? error.message : String(error)}`,
      );
      return false;
    }
  }

  private async queryRows<T>(
    query: string,
    query_params: Record<string, unknown>,
  ): Promise<T[]> {
    const result = await this.client.query({
      query,
      query_params,
      format: 'JSONEachRow',
    });
    return result.json<T>();
  }
}
