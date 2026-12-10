/**
 * LLM Mock Data - Alerts
 * Mock data for alerts-related AI insights (uptime & status-page signals).
 */

export interface MockQA {
  question: string;
  answer: string;
}

export const ALERTS_MOCK_DATA: MockQA[] = [
  {
    question: "Analyze our alert patterns to reduce fatigue",
    answer: `## Alert Fatigue Analysis

### Alert Statistics (Last 7 Days)
- **Total Alerts**: 2,847
- **Unique Incidents**: 89
- **Alerts per Incident**: 32 avg (too high!)
- **MTTA**: 4.2 minutes
- **MTTR**: 47 minutes

### Alert Distribution

| Severity | Count | % of Total | Action Rate |
|----------|-------|------------|-------------|
| Critical | 234 | 8% | 89% actioned |
| Warning | 1,456 | 51% | 23% actioned |
| Info | 1,157 | 41% | 2% actioned |

### Top Noisy Alerts

| Alert | Fires | False Positive | Recommendation |
|-------|-------|----------------|----------------|
| \`ResponseTimeHigh\` | 456 | 78% | Raise threshold 800ms→1200ms |
| \`CheckTimeout\` | 234 | 45% | Require 3 consecutive failures |
| \`SSLExpiringSoon\` | 189 | 92% | Alert at 14d instead of 30d |
| \`MonitorDegraded\` | 167 | 34% | Add rate-of-change condition |
| \`StatusPageDegraded\` | 145 | 23% | Increase window to 5min |

### Alert Correlation Clusters

**Cluster 1**: Monitor availability (correlates 89%)
- \`MonitorDown\`
- \`ResponseTimeHigh\`
- \`CheckTimeout\`
→ **Recommendation**: Create one parent alert per domain, suppress children

**Cluster 2**: Shared-host / DNS events (correlates 94%)
- \`MonitorDown\`
- \`ResponseTimeHigh\`
- \`SSLHandshakeFailed\`
→ **Recommendation**: Group monitors by domain, suppress during maintenance

### Optimization Actions
1. Raise response-time threshold: 800ms → 1200ms (saves 356 alerts/week)
2. Add 3-minute evaluation window to degraded-monitor alerts
3. Create per-domain alert hierarchy (one parent per status page)
4. Implement maintenance-window alert suppression
5. Downgrade 41% of info alerts to notification-only

**Expected Reduction**: 62% fewer alerts (2,847 → 1,082/week)`,
  },
  {
    question: "Show me all critical alerts in the last hour",
    answer: `## Critical Alerts (Last 1 Hour)

### Active Critical Alerts: 3

| Alert | Monitor | Duration | Assigned | Status |
|-------|---------|----------|----------|--------|
| MonitorDown | telemetryflow.id | 12 min | @oncall | 🔴 Active |
| ResponseTimeHigh | demo.telemetryflow.id | 8 min | @oncall | 🟡 Investigating |
| SSLExpiringSoon | github.com | 5 min | @oncall | 🟡 Acknowledged |

### Alert Details

#### 1. MonitorDown
\`\`\`yaml
Alert: MonitorDown
Monitor: telemetryflow.id (HTTPS, check every 60s)
Triggered: 12 minutes ago
Description: Last 3 checks failed (HTTP 000 / connection timeout)
Runbook: https://docs.telemetryflow.id/uptime/monitor-down
\`\`\`

#### 2. ResponseTimeHigh
\`\`\`yaml
Alert: ResponseTimeHigh
Monitor: demo.telemetryflow.id
Current: 1,840 ms (threshold: 800 ms)
Triggered: 8 minutes ago
Related: MonitorDown on telemetryflow.id (correlation: 0.88)
\`\`\`

### Recently Resolved: 2
| Alert | Monitor | Duration | Resolved |
|-------|---------|----------|----------|
| MonitorDown | demo.telemetryflow.id | 23 min | 15 min ago |
| ResponseTimeHigh | telemetryflow.id | 12 min | 23 min ago |

### Escalation Status
- **MonitorDown**: Notification sent (email + Slack), ACK'd at 14:25
- **ResponseTimeHigh**: Investigating, no ACK yet (auto-escalate in 7 min)
- **SSLExpiringSoon**: github.com cert expires in 5 days — renewal tracked`,
  },
  {
    question:
      "Investigate the telemetryflow.id outage end to end: alert, root cause, postmortem, and a mitigation roadmap",
    answer: `## Incident Investigation — telemetryflow.id Outage (INC-UPT-0467)

A full walk-through for the hero incident: **Alert → Root Cause Analysis → Postmortem → Mitigation Roadmap**, built entirely from uptime check history (no internal infrastructure telemetry).

---

## 1. Alert

| Field | Value |
|-------|-------|
| Alert | MonitorDown |
| Monitor | telemetryflow.id (HTTPS, 60s interval, 5 regions) |
| Fired | 14:12 UTC |
| Condition | \`consecutive_failures(monitor="telemetryflow.id") >= 3\` |
| Trigger | 3 consecutive checks failed (HTTP 000 / connection timeout) |
| Regions down | 5 / 5 (global, not a single-probe blip) |
| Severity | Critical |
| Correlated | ResponseTimeHigh (0.88), SSLHandshakeFailed (0.41) |

**Why it is trustworthy:** all 5 regions failed together and the failures were consecutive — the rule's multi-region + consecutive-check guards rule out a flaky probe.

---

## 2. Root Cause Analysis

### Detection Timeline (from check history)
\`\`\`text
14:08  Response time P95 climbs 210ms → 1,840ms (ResponseTimeHigh warns)
14:10  First check fails — HTTP 503 from origin
14:11  Checks fail from all 5 regions (503, then connection timeout)
14:12  3rd consecutive failure → MonitorDown fires (Critical)
14:13  Status page component "Web Application" flipped to Major Outage
14:31  Origin begins answering 200 again; response time 1,900ms → 400ms
14:34  2 consecutive successful checks → monitor auto-resolves
\`\`\`

### 5 Whys
1. **Why did the monitor go down?** 3+ consecutive HTTPS checks returned 503 then timed out, from every region.
2. **Why 503 / timeout?** The origin stopped answering within the 5s check timeout during a rolling release of v3.2.1.
3. **Why did the release cause it?** New nodes joined the load balancer before their caches were warm; cold-cache requests exceeded the timeout.
4. **Why weren't the alerts suppressed?** No maintenance window was scheduled for the release, so the deploy looked identical to a real outage.
5. **Why no early warning?** ResponseTimeHigh fired at 14:08 but at Warning severity with no auto-escalation, so it was not actioned before the hard failure.

### Root Cause
**Primary:** Cold-cache nodes added mid-rotation during the unannounced v3.2.1 release pushed response time past the 5s check timeout, producing a genuine 4-minute global outage.
**Contributing:** (a) no maintenance window around the release; (b) 5s check timeout too tight for cold-start; (c) ResponseTimeHigh warning not escalated.

### Scope / Impact (measured by uptime data)
| Dimension | Value |
|-----------|-------|
| Outage duration | 4 min 12 s (14:12–14:16 hard-down, degraded to 14:31) |
| Regions affected | 5 / 5 |
| Monthly error budget burned | 0.07% of 0.1% (70% of the window) |
| Status page | Web Application → Major Outage, auto-incident published |
| Subscribers notified | 1,284 (email + webhook) |

---

## 3. Postmortem (Blameless)

**Summary:** An unannounced rolling release of telemetryflow.id added cold-cache nodes to the pool. For ~4 minutes those nodes answered slower than the 5s check timeout, and all 5 monitoring regions recorded HTTPS failures, firing MonitorDown and publishing a Major Outage on the public status page.

**What went well**
- Multi-region + consecutive-check rule produced a true-positive with zero false alarms.
- Auto-incident + subscriber notification fired within 60s of detection.
- Auto-resolve closed the incident 2 checks after recovery — no manual cleanup.

**What went wrong**
- Release ran with no maintenance window, so a routine deploy paged on-call.
- The earlier ResponseTimeHigh warning (14:08) was never escalated.
- 5s check timeout was tighter than the origin's cold-start P99.

**Where we got lucky**
- Traffic was moderate; the cold-cache window was short. A peak-hour release would likely have breached the full monthly error budget.

### Action Items
| # | Action | Owner | Due | Status |
|---|--------|-------|-----|--------|
| 1 | Require a maintenance window for every telemetryflow.id release | @web-oncall | T+3d | Open |
| 2 | Raise check timeout 5s → 15s on this monitor | @web-oncall | T+1d | Open |
| 3 | Auto-escalate ResponseTimeHigh to Critical after 5 min | @alerting | T+2d | Open |
| 4 | Add a warm-up gate before nodes join the LB (origin team) | @platform | T+7d | Open |
| 5 | Publish the postmortem to the status page within 48h | @comms | T+2d | Open |

---

## 4. Mitigation Roadmap

### Immediate (0–24h)
- Raise the check timeout to 15s and require 3 consecutive failures (already the rule) to avoid cold-start false pages.
- Open a maintenance window template for releases that suppresses MonitorDown + ResponseTimeHigh on telemetryflow.id.

### Short term (1–2 weeks)
- Auto-escalate ResponseTimeHigh → Critical after 5 minutes so degradation is actioned before hard failure.
- Add a second keyword check ("Dashboard") so a slow-but-up origin is distinguished from a true outage.
- Wire the deploy pipeline to open/close the maintenance window automatically.

### Long term (1–2 months)
- Multi-CDN / standby-region failover for telemetryflow.id to shrink cold-start exposure.
- SLO dashboard with error-budget burn-rate alerts (fast-burn 2h, slow-burn 24h) driven by uptime data.
- Quarterly game-day: trigger a controlled MonitorDown and rehearse the Alert→RCA→Postmortem flow.

**Projected impact:** eliminates release-driven false pages, cuts MonitorDown MTTA by escalating the earlier warning, and keeps monthly error-budget burn under 20% for routine deploys.`,
  },
  {
    question: "What alerts fired during the last deployment?",
    answer: `## Deployment Alert Correlation

### Deployment Details
- **Target**: telemetryflow.id (production site) v3.2.1
- **Time**: 14:30-14:45 UTC
- **Strategy**: Rolling release behind load balancer
- **Monitors**: HTTP + HTTPS synthetic checks (30s interval)

### Alerts During Deployment
| Time | Alert | Severity | Duration | Status |
|------|-------|----------|----------|--------|
| 14:32 | ResponseTimeHigh | Warning | 3 min | Auto-resolved |
| 14:33 | KeywordMissing | Warning | 4 min | Auto-resolved |
| 14:34 | ResponseTimeHigh | Warning | 5 min | Auto-resolved |
| 14:36 | MonitorDown | Critical | 2 min | False positive |

### Analysis
All alerts were deployment-related and auto-resolved within 5 minutes:
- **ResponseTimeHigh**: Cold caches as new nodes warmed up
- **KeywordMissing**: Maintenance banner briefly replaced page content
- **ResponseTimeHigh**: Traffic redistribution across the new nodes
- **MonitorDown**: One check hit a node mid-rotation (single failed probe)

### Deployment Impact
| Metric | Before | During | After |
|--------|--------|--------|-------|
| Error Rate | 0.2% | 2.3% | 0.2% |
| Response Time P95 | 234ms | 567ms | 198ms |
| Availability | 100% | 99.7% | 100% |

### Recommendations
1. Schedule a maintenance window to suppress these alerts during releases
2. Raise the failed-check threshold to 2 consecutive failures for this monitor
3. Configure PodDisruptionBudget for smoother rollouts`,
  },
  {
    question: "Find recurring alerts for SLA report",
    answer: `## Recurring Alert Analysis

### Time Period: Last 30 Days
- **Total Unique Alerts**: 45
- **Recurring (>5 times)**: 12
- **Total Occurrences**: 2,347

### Most Frequent Alerts
| Alert | Occurrences | Avg Duration | Impact | Trend |
|-------|-------------|--------------|--------|-------|
| ResponseTimeHigh | 156 | 8 min | Low | ↑ +23% |
| KeywordMissing | 89 | 15 min | Medium | → |
| SSLExpiringSoon | 45 | 2 hours | Low | ↓ -12% |
| MonitorDown | 34 | 12 min | High | → |
| DNSResolutionFailed | 28 | 5 min | Low | → |

### SLA Impact Analysis
| Metric | Target | Actual | Gap |
|--------|--------|--------|-----|
| Availability | 99.9% | 99.87% | -0.03% |
| Failed-check Rate | <0.5% | 0.34% | ✅ Met |
| Response Time P99 | <500ms | 456ms | ✅ Met |

### Breach Minutes
| Category | Minutes | Impact |
|----------|---------|--------|
| Total downtime | 18.7 min | SLA breach |
| MonitorDown | 12 min | Primary cause |
| DNSResolutionFailed | 4.5 min | Secondary |
| Other | 2.2 min | Minor |

### Root Cause of Recurring Alerts
| Alert | Root Cause | Fix Status |
|-------|------------|------------|
| ResponseTimeHigh | Undersized origin | In progress |
| KeywordMissing | Intermittent maintenance banner | Scheduled |
| SSLExpiringSoon | Manual cert renewal | Fixed (auto-renew) |

### Recommendations
1. Right-size the telemetryflow.id origin
2. Exclude the maintenance banner from keyword checks
3. Enable auto-renew for all tracked certificates`,
  },
  {
    question: "Show on-call metrics",
    answer: `## On-Call Metrics (This Week)

### Current On-Call
- **Primary**: @john (Platform Team)
- **Secondary**: @sarah (SRE Team)
- **Shift**: Mon 09:00 - Mon 09:00 UTC

### Performance Metrics
| Metric | Value | Target | Status |
|--------|-------|--------|--------|
| Pages received | 23 | <30 | ✅ Met |
| MTTA (Mean Time to Acknowledge) | 4.2 min | <5 min | ✅ Met |
| MTTR (Mean Time to Resolve) | 47 min | <60 min | ✅ Met |
| Sleep interrupts | 3 | <2 | ⚠️ Exceeded |
| Escalations | 2 | <3 | ✅ Met |

### Alert Breakdown by Time
| Time Period | Alerts | Sleep Impact |
|-------------|--------|--------------|
| 09:00-18:00 | 12 | None |
| 18:00-22:00 | 5 | Low |
| 22:00-02:00 | 2 | Medium |
| 02:00-09:00 | 4 | High |

### Top Alerts This Week
| Alert | Count | Avg MTTR | Feedback |
|-------|-------|----------|----------|
| MonitorDown | 8 | 23 min | Actionable |
| ResponseTimeHigh | 6 | 12 min | Needs tuning |
| DNSResolutionFailed | 5 | 34 min | Actionable |
| SSLExpiringSoon | 4 | 45 min | Preventable |

### On-Call Feedback
\`\`\`
"Too many non-actionable alerts during night hours.
ResponseTimeHigh fires on every deployment.
Need better runbooks for DNS alerts."
- @john
\`\`\`

### Recommendations
1. Suppress ResponseTimeHigh during deployments
2. Add more context to DNS alerts
3. Review night-time alert thresholds`,
  },
  {
    question: "Alert severity distribution",
    answer: `## Alert Severity Report

### Distribution (Last 30 Days)
| Severity | Count | % | Avg Duration | Action Rate |
|----------|-------|---|--------------|-------------|
| Critical | 45 | 5% | 23 min | 95% |
| High | 123 | 13% | 34 min | 78% |
| Medium | 345 | 36% | 45 min | 45% |
| Low | 456 | 48% | 67 min | 12% |

### Severity vs Impact
| Severity | True Positive | False Positive | Impact |
|----------|---------------|----------------|--------|
| Critical | 89% | 11% | Revenue/Availability |
| High | 72% | 28% | Performance |
| Medium | 56% | 44% | Operational |
| Low | 34% | 66% | Informational |

### Severity Trends
| Severity | This Week | Last Week | Change |
|----------|-----------|-----------|--------|
| Critical | 12 | 8 | ↑ +50% |
| High | 34 | 28 | ↑ +21% |
| Medium | 89 | 92 | ↓ -3% |
| Low | 123 | 145 | ↓ -15% |

### Severity Review Recommendations
| Current | Proposed | Alerts Affected | Reason |
|---------|----------|-----------------|--------|
| High → Medium | KeywordMissing | 23 | Non-critical |
| Low → Medium | SSLExpireSoon | 8 | Action needed |
| Medium → Low | ResponseTimeWarn | 45 | Too early |

### Action Items
1. Review Critical alert increase (+50%)
2. Reclassify 5 alert severities
3. Reduce Low severity false positives`,
  },
  {
    question: "Show silenced alerts",
    answer: `## Silenced Alerts

### Active Silences: 5

| Alert | Silenced By | Reason | Expires | Status |
|-------|-------------|--------|---------|--------|
| MaintenanceMode | @devops | Planned maintenance | 2h | Active |
| ResponseTime-telemetryflow | @john | Expected release load | 4h | Active |
| KeywordMissing-demo | @sarah | Banner deploy in progress | 1h | Active |
| SSLExpiring-github | @mike | Renewal scheduled | 6h | Active |
| DNSLatency | @system | Auto-silence | 30m | Active |

### Silence Details

#### MaintenanceMode
\`\`\`yaml
Matchers:
  - check_type = "https"
  - monitor =~ "telemetryflow.id.*"
Created: @devops
Reason: "Scheduled status-page maintenance window"
Expires: 2025-02-02T16:00:00Z
Ticket: JIRA-1234
\`\`\`

### Recently Expired Silences (Last 24h)
| Alert | Duration | Expired | Created By |
|-------|----------|---------|------------|
| DeploymentAlerts | 2h | 8h ago | @deploy-bot |
| ResponseTime-staging | 4h | 12h ago | @qa-team |
| ResponseTime-report | 1h | 18h ago | @john |

### Silence Statistics
| Metric | This Week | Last Week |
|--------|-----------|-----------|
| Total silences | 23 | 18 |
| Avg duration | 3.2h | 2.8h |
| Auto-silences | 5 | 3 |
| Expired without incident | 21 | 16 |

### Recommendations
1. Review MaintenanceMode scope (too broad)
2. Add auto-expiry reminders
3. Require ticket for silences > 4h`,
  },
  {
    question: "Find flapping alerts",
    answer: `## Flapping Alert Detection

### Definition
Alert is "flapping" when it fires and resolves >3 times in 1 hour

### Flapping Alerts Detected: 4

| Alert | Flap Count | Pattern | Monitor |
|-------|------------|---------|----------|
| ResponseTime-telemetryflow | 12 | Every 15 min | telemetryflow.id |
| KeywordMissing-demo | 8 | Random | demo.telemetryflow.id |
| ResponseTime-api | 6 | Peak hours | api.telemetryflow.id |
| MonitorDown-github | 5 | Every 20 min | github.com |

### Flapping Analysis: ResponseTime-telemetryflow

\`\`\`
Timeline (Last 2 hours):
12:00 ━━[FIRE]━━[RESOLVE]━━━━━━━━━━━━━━━
12:15 ━━━━━━━━━━[FIRE]━━[RESOLVE]━━━━━━━
12:30 ━━━━━━━━━━━━━━━━[FIRE]━━[RESOLVE]━
12:45 ━━━━━━━━━━[FIRE]━━[RESOLVE]━━━━━━━
13:00 ━━━━━━━━━━━━━━[FIRE]━━[RESOLVE]━━━
...
\`\`\`

### Root Cause Analysis
| Alert | Root Cause | Fix |
|-------|------------|-----|
| ResponseTime-telemetryflow | Threshold too close to baseline | Increase to 800ms |
| KeywordMissing-demo | Intermittent maintenance banner | Add hysteresis |
| ResponseTime-api | No consecutive-check window | Require 3 checks |
| MonitorDown-github | Single-probe flakiness | Require 2 regions |

### Impact of Flapping
| Metric | Value |
|--------|-------|
| Pages to on-call | 31 unnecessary |
| Alert fatigue score | High |
| MTTA degradation | +45% |

### Recommendations
1. Require 3 consecutive failed checks before firing
2. Implement hysteresis (fire at 800ms, resolve at 600ms)
3. Require failures from 2+ regions before paging`,
  },
  {
    question: "Alert routing summary",
    answer: `## Alert Routing Configuration

### Routing Rules
| Severity | Route | Notification | Escalation |
|----------|-------|--------------|------------|
| Critical | PagerDuty | Page + Slack | 5 min → Secondary |
| High | Slack #oncall | Slack only | 15 min → Primary |
| Medium | Slack #alerts | Slack only | 1h → Team lead |
| Low | Email digest | Daily email | None |

### Route Details

#### Critical Path
\`\`\`yaml
match:
  severity: critical
receiver: pagerduty-critical
continue: true
routes:
  - receiver: slack-oncall
  - receiver: email-oncall
\`\`\`

### Team Routing
| Team | Monitors | Channel | On-Call |
|------|----------|---------|---------|
| Web | telemetryflow.id, demo.telemetryflow.id | #uptime-web | @web-oncall |
| API | api.telemetryflow.id, github.com | #uptime-api | @api-oncall |
| SSL/Certs | *.telemetryflow.id (cert expiry) | #uptime-ssl | @ssl-oncall |

### Escalation Matrix
| Level | Time | Contact | Method |
|-------|------|---------|--------|
| L1 | 0 min | On-call engineer | PagerDuty |
| L2 | 5 min | Secondary on-call | PagerDuty |
| L3 | 15 min | Team lead | Phone |
| L4 | 30 min | Engineering manager | Phone |

### Routing Statistics
| Route | Alerts/Week | Avg Response |
|-------|-------------|--------------|
| PagerDuty | 23 | 3.2 min |
| Slack #oncall | 156 | 12 min |
| Email digest | 234 | N/A |`,
  },
  {
    question: "Show alert acknowledgments",
    answer: `## Alert Acknowledgments (Last 24 Hours)

### Summary
- **Total Alerts**: 89
- **Acknowledged**: 78 (88%)
- **Auto-resolved**: 11 (12%)
- **Unacknowledged**: 0 ✅

### Acknowledgment by Responder
| Responder | Acked | Avg Response | Role |
|-----------|-------|--------------|------|
| @john | 34 | 3.2 min | Primary |
| @sarah | 28 | 4.5 min | Secondary |
| @mike | 16 | 2.8 min | Backup |

### Acknowledgment Timeline
| Time Range | Alerts | Avg Ack Time |
|------------|--------|--------------|
| 00:00-06:00 | 8 | 5.2 min |
| 06:00-12:00 | 23 | 3.4 min |
| 12:00-18:00 | 34 | 2.8 min |
| 18:00-24:00 | 24 | 4.1 min |

### Acknowledgment vs Resolution
| Alert | Ack Time | Resolve Time | Gap |
|-------|----------|--------------|-----|
| MonitorDown | 2 min | 23 min | 21 min |
| DNSResolutionFailed | 3 min | 15 min | 12 min |
| ResponseTimeHigh | 5 min | 8 min | 3 min |

### Unacked Alert Patterns
| Pattern | Occurrences | Reason |
|---------|-------------|--------|
| Auto-resolved before ack | 8 | Transient issues |
| Weekend overnight | 3 | Delayed response |

### Recommendations
1. Maintain excellent ack rate (>85%)
2. Review overnight response times
3. Add auto-ack for known transient alerts`,
  },
  {
    question: "Analyze alert correlation",
    answer: `## Alert Correlation Analysis

### Correlation Clusters Detected: 8

### Cluster 1: DNS Chain (Correlation: 0.94)
\`\`\`
[ROOT] DNSResolutionFailed
  └─ ConnectTimeout (lag: 30s)
      └─ MonitorDown (lag: 60s)
          └─ StatusPageDegraded (lag: 90s)
\`\`\`

### Cluster 2: Origin Cascade (Correlation: 0.89)
\`\`\`
[ROOT] ResponseTimeHigh
  └─ ConnectTimeout (lag: 60s)
      └─ MonitorDown (lag: 120s)
          └─ StatusPageDegraded (lag: 180s)
\`\`\`

### Correlation Matrix
| Alert A | Alert B | Correlation | Lag |
|---------|---------|-------------|-----|
| DNSResolutionFailed | MonitorDown | 0.94 | 60s |
| ResponseTimeHigh | ConnectTimeout | 0.89 | 60s |
| ConnectTimeout | MonitorDown | 0.78 | 30s |
| SSLHandshakeFailed | MonitorDown | 0.67 | 120s |

### Root Cause Identification
| Incident Time | Root Cause | Child Alerts |
|---------------|------------|--------------|
| 14:00 | MonitorDown | 5 alerts |
| 12:30 | ResponseTimeHigh | 3 alerts |
| 10:15 | DeploymentFailed | 4 alerts |

### Alert Suppression Opportunities
| Parent Alert | Child Alerts | Savings |
|--------------|--------------|---------|
| MonitorDown | 4 alerts | 16/week |
| ResponseTimeHigh | 3 alerts | 12/week |
| DNSResolutionFailed | 2 alerts | 8/week |

### Recommendations
1. Implement alert grouping by correlation
2. Add root cause badges to child alerts
3. Configure 2-minute suppression window`,
  },
  {
    question: "Show alert threshold recommendations",
    answer: `## Alert Threshold Recommendations

### ML-Based Analysis
Analyzed 30 days of check history and alert history

### Recommended Changes

| Alert | Current | Recommended | Confidence | Impact |
|-------|---------|-------------|------------|--------|
| ResponseTimeHigh | 500ms | 800ms | 94% | -45% alerts |
| ResponseTimeWarn | 300ms | 450ms | 89% | -32% alerts |
| SSLExpiringSoon | 30d | 14d | 87% | -28% alerts |
| FailedCheckRate | 0.5% | 1.0% | 78% | -23% alerts |
| ResponseTimeP99 | 500ms | 750ms | 82% | -18% alerts |

### Threshold Analysis: ResponseTimeHigh

\`\`\`
Current Threshold: 500ms
Baseline Mean: 210ms
Baseline StdDev: 95ms

Recommendation: 800ms (mean + 3*stddev)
Rationale: Current threshold catches normal variance

False Positive Rate:
  - Current (500ms): 78%
  - Proposed (800ms): 12%
\`\`\`

### Evaluation Window Recommendations
| Alert | Current | Recommended | Reason |
|-------|---------|-------------|--------|
| ResponseTimeHigh | 1 check | 3 checks | Reduce transient spikes |
| KeywordMissing | 1 check | 3 checks | Ignore brief banners |
| ResponseTimeP99 | 1 check | 3 checks | Smooth out outliers |

### Expected Impact
| Metric | Current | After Changes |
|--------|---------|---------------|
| Alerts/week | 456 | 267 |
| False positives | 156 | 34 |
| True positives | 300 | 233 |
| Missed incidents | 0 | 0 (estimated) |

### Validation Plan
1. Apply changes to staging first
2. Monitor for 1 week
3. Review missed incidents
4. Roll out to production`,
  },
  {
    question: "Find alerts by monitor",
    answer: `## Alerts by Monitor (Last 7 Days)

### Monitor Alert Summary
| Monitor | Total | Critical | High | Medium | Low |
|---------|-------|----------|------|--------|-----|
| telemetryflow.id | 89 | 5 | 23 | 34 | 27 |
| demo.telemetryflow.id | 67 | 3 | 18 | 28 | 18 |
| api.telemetryflow.id | 45 | 2 | 12 | 21 | 10 |
| github.com | 23 | 1 | 8 | 9 | 5 |
| status.telemetryflow.id | 34 | 2 | 10 | 14 | 8 |

### Alert Details: telemetryflow.id

#### Critical Alerts (5)
| Alert | Occurrences | Avg Duration |
|-------|-------------|--------------|
| MonitorDown | 2 | 12 min |
| ResponseTimeHigh | 2 | 8 min |
| DNSResolutionFailed | 1 | 23 min |

#### High Alerts (23)
| Alert | Occurrences | Pattern |
|-------|-------------|---------|
| ResponseTimeHigh | 12 | Peak hours |
| KeywordMissing | 8 | Maintenance banner |
| SSLExpiringSoon | 3 | Cert renewal |

### Monitor Health Score
| Monitor | Alerts/Day | Health Score |
|---------|------------|--------------|
| github.com | 3.3 | 95/100 |
| status.telemetryflow.id | 4.9 | 88/100 |
| api.telemetryflow.id | 6.4 | 82/100 |
| demo.telemetryflow.id | 9.6 | 74/100 |
| telemetryflow.id | 12.7 | 65/100 |

### Recommendations
1. Focus on telemetryflow.id stability
2. Review demo.telemetryflow.id alert patterns
3. Investigate origin response-time reliability`,
  },
  {
    question: "Show alert runbook coverage",
    answer: `## Runbook Coverage Analysis

### Overall Coverage
- **Total Alerts**: 45 unique alert types
- **With Runbook**: 34 (76%)
- **Without Runbook**: 11 (24%)

### Coverage by Severity
| Severity | Total | With Runbook | Coverage |
|----------|-------|--------------|----------|
| Critical | 8 | 8 | 100% ✅ |
| High | 12 | 10 | 83% |
| Medium | 15 | 10 | 67% |
| Low | 10 | 6 | 60% |

### Alerts Missing Runbooks
| Alert | Severity | Occurrences | Priority |
|-------|----------|-------------|----------|
| KeywordMissing | High | 34 | P1 |
| SlowResponseDetected | High | 23 | P1 |
| CertChainIncomplete | Medium | 18 | P2 |
| RedirectLoopDetected | Medium | 15 | P2 |
| DNSLatencyHigh | Medium | 12 | P2 |

### Runbook Quality Score
| Runbook | Completeness | Last Updated | Score |
|---------|--------------|--------------|-------|
| MonitorDownFailover | 100% | 2 weeks | 95/100 |
| SSLRenewal | 90% | 1 month | 85/100 |
| DNSResolutionFailed | 80% | 3 months | 70/100 |
| ResponseTimeHigh | 60% | 6 months | 50/100 |

### Runbook Usage Statistics
| Metric | Value |
|--------|-------|
| Avg runbook access/incident | 1.8 |
| Runbook contributed to resolution | 67% |
| Time saved (estimated) | 8 min/incident |

### Recommendations
1. Create runbooks for P1 missing alerts
2. Update stale runbooks (>3 months)
3. Add troubleshooting steps to ResponseTimeHigh runbook`,
  },
  {
    question: "Analyze maintenance window alerts",
    answer: `## Maintenance Window Alert Analysis

### Recent Maintenance Windows (Last 30 Days)
| Window | Date | Duration | Suppressed |
|--------|------|----------|------------|
| SSL Renewal (telemetryflow.id) | Feb 1 | 2 hours | 45 alerts |
| Status Page Migration | Jan 28 | 4 hours | 89 alerts |
| DNS Cutover (demo.telemetryflow.id) | Jan 15 | 1 hour | 23 alerts |
| Status Page Content Deploy | Jan 10 | 30 min | 12 alerts |

### Alert Suppression Effectiveness
| Window | Expected | Actual | Leaked |
|--------|----------|--------|--------|
| SSL Renewal | 50 | 45 | 5 (10%) |
| Status Page Migration | 100 | 89 | 11 (11%) |
| DNS Cutover | 25 | 23 | 2 (8%) |

### Leaked Alerts Analysis
| Alert | Reason | Fix |
|-------|--------|-----|
| ResponseTimeHigh | Not in scope | Expand matchers |
| MonitorDown | Wrong label | Fix monitor selector |
| StatusPageDegraded | Timing | Extend window |

### Post-Maintenance Alerts
| Window | Alerts 1h After | Normal Rate | Elevated |
|--------|-----------------|-------------|----------|
| SSL Renewal | 23 | 5 | ⚠️ Yes |
| Status Page Migration | 12 | 8 | Slight |
| DNS Cutover | 6 | 5 | No |

### Maintenance Window Best Practices
\`\`\`yaml
# Example: SSL renewal maintenance window
silence:
  matchers:
    - monitor=~"telemetryflow.id.*"
    - type="https"
  duration: 2h
  buffer_before: 15m  # Start early
  buffer_after: 30m   # Extend after
  notify: ["#uptime-web"]
\`\`\`

### Recommendations
1. Add 30-min post-maintenance buffer
2. Fix label selectors for leaked alerts
3. Create maintenance window templates`,
  },
  {
    question: "Show alert volume trends",
    answer: `## Alert Volume Trends

### Weekly Trend (Last 8 Weeks)
| Week | Total | Critical | Trend |
|------|-------|----------|-------|
| W1 | 234 | 12 | ↑ |
| W2 | 267 | 15 | ↑ |
| W3 | 245 | 11 | ↓ |
| W4 | 289 | 18 | ↑ |
| W5 | 312 | 21 | ↑ |
| W6 | 278 | 14 | ↓ |
| W7 | 256 | 13 | ↓ |
| W8 | 301 | 17 | ↑ |

### Daily Pattern
| Day | Avg Alerts | Peak Hour |
|-----|------------|-----------|
| Monday | 45 | 10:00 |
| Tuesday | 38 | 14:00 |
| Wednesday | 42 | 11:00 |
| Thursday | 48 | 15:00 |
| Friday | 52 | 16:00 |
| Saturday | 23 | 12:00 |
| Sunday | 18 | 10:00 |

### Hourly Distribution
\`\`\`
Hour  Alerts
00:00 ████░░░░░░ 8
06:00 ██████░░░░ 12
09:00 ████████████████ 32 (peak)
12:00 ████████████ 24
15:00 ██████████████ 28
18:00 ████████░░ 16
21:00 ██████░░░░ 12
\`\`\`

### Alert Type Trends
| Alert Type | 4 Weeks Ago | Now | Change |
|------------|-------------|-----|--------|
| Performance | 89 | 123 | ↑ +38% |
| Availability | 45 | 34 | ↓ -24% |
| Security | 12 | 15 | ↑ +25% |
| Capacity | 34 | 28 | ↓ -18% |

### Analysis
- **Overall trend**: +12% over 8 weeks
- **Primary driver**: Performance alerts
- **Improvement**: Availability alerts down

### Recommendations
1. Investigate performance alert increase
2. Continue availability improvements
3. Monitor security alert uptick`,
  },
  {
    question: "Find alerts with longest resolution time",
    answer: `## Longest Resolution Time Analysis

### Top 10 Longest Alerts (Last 30 Days)
| Alert | Monitor | Duration | Resolved By |
|-------|---------|----------|-------------|
| MonitorDown | telemetryflow.id | 4h 23m | @web-oncall |
| DNSResolutionFailed | demo.telemetryflow.id | 3h 45m | @web-oncall |
| MajorOutage | api.telemetryflow.id | 2h 15m | @api-oncall |
| SSLExpired | github.com | 1h 56m | @ssl-oncall |
| ResponseTimeHigh | demo.telemetryflow.id | 1h 34m | @web-oncall |

### Resolution Time by Severity
| Severity | Avg Resolution | Target | Status |
|----------|----------------|--------|--------|
| Critical | 23 min | 15 min | ⚠️ Over |
| High | 45 min | 30 min | ⚠️ Over |
| Medium | 2h 15m | 4 hours | ✅ Met |
| Low | 8h 30m | 24 hours | ✅ Met |

### Resolution Time Breakdown
| Phase | Avg Duration | % of Total |
|-------|--------------|------------|
| Detection | 2 min | 4% |
| Acknowledgment | 4 min | 8% |
| Investigation | 18 min | 36% |
| Resolution | 22 min | 44% |
| Verification | 4 min | 8% |

### Long Resolution Root Causes
| Cause | Occurrences | Avg Added Time |
|-------|-------------|----------------|
| Missing runbook | 23 | +34 min |
| Wrong escalation | 12 | +23 min |
| External dependency | 18 | +45 min |
| Complex diagnosis | 8 | +56 min |

### Recommendations
1. Create runbooks for top 5 longest alerts
2. Review escalation paths for critical alerts
3. Add external dependency status to alerts`,
  },
  {
    question: "Show alert dependency mapping",
    answer: `## Alert Dependency Mapping

### Monitor Dependencies
\`\`\`
[api.telemetryflow.id] (12 alerts/week)
├── [auth endpoint] (5 alerts/week)
│   └── [primary DNS] (2 alerts/week)
├── [demo.telemetryflow.id] (8 alerts/week)
│   ├── [status.telemetryflow.id] (4 alerts/week)
│   └── [telemetryflow.id] (10 alerts/week)
│       └── [upstream CDN] (3 alerts/week)
└── [github.com] (3 alerts/week)
    └── [github CDN] (2 alerts/week)
\`\`\`

### Cascade Risk Matrix
| If This Fails | These Alert | Impact |
|---------------|-------------|--------|
| primary DNS | 3 monitors | High |
| telemetryflow.id | 2 monitors | High |
| github CDN | 1 monitor | Medium |
| upstream CDN | 1 monitor | Medium |

### Historical Cascades
| Root Cause | Cascade Size | Duration | Date |
|------------|--------------|----------|------|
| primary DNS failure | 5 alerts | 23 min | Jan 15 |
| telemetryflow.id origin down | 3 alerts | 12 min | Jan 22 |
| upstream CDN outage | 8 alerts | 45 min | Jan 28 |

### Dependency Alert Configuration
\`\`\`yaml
# Example: telemetryflow.id depends on its DNS + CDN
alert: TelemetryflowDown
depends_on:
  - PrimaryDNSDown
  - UpstreamCDNDown
suppress_if_parent_firing: true
\`\`\`

### Single Points of Failure
| Component | Dependent Monitors | Mitigation |
|-----------|-------------------|------------|
| primary DNS | 3 | Secondary DNS |
| api.telemetryflow.id | All | Load balanced |
| upstream CDN | 4 | Multi-CDN |

### Recommendations
1. Implement dependency-aware alerting
2. Add redundancy for SPOFs
3. Create cascade prevention alerts`,
  },
  {
    question: "Analyze alert notification channels",
    answer: `## Alert Notification Channel Analysis

### Channel Performance
| Channel | Alerts Sent | Delivery Rate | Avg Latency |
|---------|-------------|---------------|-------------|
| PagerDuty | 234 | 99.9% | 2.3s |
| Slack | 1,456 | 99.5% | 1.2s |
| Email | 890 | 98.2% | 8.5s |
| SMS | 45 | 97.8% | 4.5s |
| Webhook | 234 | 99.1% | 3.2s |

### Channel by Severity
| Severity | Primary | Secondary | Tertiary |
|----------|---------|-----------|----------|
| Critical | PagerDuty | Slack | SMS |
| High | Slack | Email | - |
| Medium | Slack | - | - |
| Low | Email (digest) | - | - |

### Response Time by Channel
| Channel | Avg Response | Best | Worst |
|---------|--------------|------|-------|
| PagerDuty | 3.2 min | 1 min | 8 min |
| Slack | 12 min | 2 min | 45 min |
| Email | 2.3 hr | 15 min | 8 hr |
| SMS | 5 min | 1 min | 15 min |

### Notification Failures (Last 30 Days)
| Channel | Failures | Cause |
|---------|----------|-------|
| Email | 16 | Bounce/spam |
| SMS | 10 | Invalid number |
| Webhook | 8 | Timeout |
| Slack | 7 | Rate limit |
| PagerDuty | 1 | API error |

### Channel Recommendations
| Issue | Solution |
|-------|----------|
| Email bounces | Verify addresses |
| SMS failures | Update phone numbers |
| Webhook timeouts | Increase timeout |
| Slack rate limits | Batch notifications |

### Cost Analysis
| Channel | Cost/Month | Alerts | Cost/Alert |
|---------|------------|--------|------------|
| PagerDuty | $234 | 234 | $1.00 |
| Twilio SMS | $45 | 45 | $1.00 |
| Slack | $0 | 1,456 | $0.00 |
| Email | $12 | 890 | $0.01 |`,
  },
  {
    question: "Show alert deduplication effectiveness",
    answer: `## Alert Deduplication Analysis

### Deduplication Statistics
| Metric | Value |
|--------|-------|
| Raw alerts generated | 8,901 |
| After deduplication | 2,347 |
| Dedup ratio | 73.6% |
| Savings | 6,554 alerts |

### Deduplication by Alert
| Alert | Raw | Deduped | Reduction |
|-------|-----|---------|-----------|
| ResponseTimeHigh | 1,234 | 234 | 81% |
| KeywordMissing | 890 | 156 | 82% |
| MonitorDown | 567 | 89 | 84% |
| DNSResolutionFailed | 456 | 123 | 73% |
| SSLExpiringSoon | 345 | 78 | 77% |

### Deduplication Rules
\`\`\`yaml
# Example dedup configuration
group_by: [alertname, monitor, check_type]
group_wait: 30s
group_interval: 5m
repeat_interval: 4h
\`\`\`

### Grouping Effectiveness
| Group | Alerts/Group | Max Group Size |
|-------|--------------|----------------|
| By monitor | 4.2 | 23 |
| By alert type | 3.8 | 18 |
| By check type | 2.9 | 12 |

### Missed Groupings
| Pattern | Occurrence | Fix |
|---------|------------|-----|
| Same issue, different labels | 89 | Normalize labels |
| Timing misalignment | 45 | Extend group_wait |
| Cross-service incident | 23 | Add correlation |

### Recommendations
1. Increase group_wait to 60s
2. Add service_group label for grouping
3. Implement cross-service correlation`,
  },
  {
    question: "Find alerts with missing context",
    answer: `## Alert Context Quality Analysis

### Context Completeness
| Field | Coverage | Importance |
|-------|----------|------------|
| Monitor name | 100% | Critical |
| Check type (HTTP/TCP/SSL) | 98% | Critical |
| Severity | 100% | Critical |
| Runbook URL | 76% | High |
| Status page link | 67% | High |
| Last response snapshot | 34% | Medium |
| Recent changes | 23% | Medium |

### Alerts Missing Critical Context
| Alert | Missing Fields | Priority |
|-------|----------------|----------|
| ResponseTimeHigh | monitor, status page | P1 |
| MonitorDown | runbook, response snapshot | P1 |
| KeywordMissing | expected keyword, region | P1 |
| SSLExpiringSoon | monitor, status page | P2 |
| DNSResolutionFailed | monitor, response snapshot | P2 |

### Example: Well-Contextualized Alert
\`\`\`yaml
alert: MonitorDown
labels:
  severity: critical
  monitor: telemetryflow.id
  check_type: https
  team: web
annotations:
  summary: "{{ $labels.monitor }} is DOWN ({{ $value }} consecutive failed checks)"
  description: "HTTPS check failed for 3 consecutive intervals"
  runbook: "https://runbooks.telemetryflow.id/monitor-down"
  status_page: "https://status.telemetryflow.id/telemetryflow"
  response_snapshot: "https://uptime.telemetryflow.id/monitors/{{ $labels.monitor }}/checks"
  recent_changes: "deployment: v2.3.1 (2h ago)"
\`\`\`

### Context Usage Statistics
| Field | Accessed | Helpful Rating |
|-------|----------|----------------|
| Runbook | 78% | 4.2/5 |
| Status page | 89% | 4.5/5 |
| Response snapshot | 45% | 4.8/5 |
| Recent changes | 34% | 4.6/5 |

### Recommendations
1. Add runbook URLs to all High/Critical alerts
2. Auto-link to the relevant status page
3. Attach the last response snapshot to each alert
4. Add deployment context annotation`,
  },
  {
    question: "Show alert cost analysis",
    answer: `## Alert Cost Analysis

### Alert Volume Costs
| Category | Alerts/Month | Cost | Trend |
|----------|--------------|------|-------|
| Email | 12,345 | $45 | Stable |
| SMS | 2,345 | $234 | Rising |
| PagerDuty | 890 | $89 | Stable |
| Slack | 45,678 | Free | Rising |

### Cost Breakdown
| Monitor | Alerts | Cost/Alert | Total |
|---------|--------|------------|-------|
| telemetryflow.id | 456 | $0.12 | $54.72 |
| demo.telemetryflow.id | 234 | $0.08 | $18.72 |
| api.telemetryflow.id | 189 | $0.05 | $9.45 |

### Cost Optimization
| Opportunity | Current | Proposed | Savings |
|-------------|---------|----------|---------|
| Reduce SMS | 2,345 | 500 | $185/mo |
| Deduplicate | 45K | 30K | $45/mo |
| Batch notifications | - | Enable | $23/mo |

### Recommendations
1. Escalate to SMS only for Critical alerts
2. Enable alert batching for Warning level
3. Use webhook instead of email for Info level`,
  },
  {
    question: "Analyze alert correlation rules",
    answer: `## Alert Correlation Rules

### Active Rules
| Rule | Trigger | Suppresses | Effectiveness |
|------|---------|------------|---------------|
| DNS-cascade | DNS_FAIL | 5 downstream | 89% |
| Origin-chain | MONITOR_DOWN | 3 monitors | 92% |
| Deploy-window | DEPLOY_START | All warnings | 95% |

### Correlation Statistics
| Metric | Value | Improvement |
|--------|-------|-------------|
| Alerts before correlation | 4,567/hr | Baseline |
| Alerts after correlation | 1,234/hr | -73% |
| Root cause identified | 89% | +45% |

### Suggested New Rules
| Pattern Detected | Frequency | Suggested Rule |
|------------------|-----------|----------------|
| DNS → Connect → Down | 45/week | Create cascade |
| SSL → Handshake → Down | 23/week | Create cascade |
| Origin → Timeout → Down | 12/week | Create cascade |

### Rule Configuration
- Correlation window: 5 minutes
- Minimum confidence: 80%
- Auto-learn: Enabled`,
  },
  {
    question: "Show alert SLA compliance",
    answer: `## Alert SLA Compliance

### Response Time SLAs
| Severity | Target | Actual | Status |
|----------|--------|--------|--------|
| Critical | <5min | 3.2min | Met |
| High | <15min | 12min | Met |
| Medium | <1hr | 45min | Met |
| Low | <4hr | 2.5hr | Met |

### Resolution Time SLAs
| Severity | Target | Actual | Status |
|----------|--------|--------|--------|
| Critical | <1hr | 45min | Met |
| High | <4hr | 3.2hr | Met |
| Medium | <8hr | 6.5hr | Met |
| Low | <24hr | 18hr | Met |

### Compliance Trends
| Month | Compliance | Incidents |
|-------|------------|-----------|
| Oct | 98.5% | 2 breaches |
| Nov | 97.2% | 4 breaches |
| Dec | 99.1% | 1 breach |
| Jan | 99.8% | 0 breaches |

### SLA Breach Analysis
Last breach: Dec 15 - Critical alert response 7min (target: 5min)
Root cause: On-call engineer phone on DND`,
  },
  {
    question: "Analyze alert noise patterns",
    answer: `## Alert Noise Analysis

### Noise Sources
| Source | Volume | % of Total | Action |
|--------|--------|------------|--------|
| Flapping | 234/hr | 23% | Tune threshold |
| Duplicates | 156/hr | 15% | Deduplicate |
| False positives | 89/hr | 9% | Review rules |
| Auto-resolved | 567/hr | 56% | OK |

### Flapping Alerts
| Alert | Flaps/hr | Pattern |
|-------|----------|---------|
| RESPONSE_TIME_HIGH | 23 | Every 5min |
| KEYWORD_MISSING | 15 | Hourly |
| RESPONSE_TIME_P99 | 12 | Random |

### Noise Reduction Results
| Action | Before | After | Reduction |
|--------|--------|-------|-----------|
| Hysteresis added | 234 | 45 | -81% |
| Dedup window | 156 | 23 | -85% |
| Threshold tuned | 89 | 34 | -62% |

### Recommendations
1. Add 2-check hysteresis to RESPONSE_TIME_HIGH
2. Increase dedup window to 15min
3. Raise RESPONSE_TIME_P99 threshold to 800ms`,
  },
  {
    question: "Show alert routing configuration",
    answer: `## Alert Routing Configuration

### Current Routes
| Alert Pattern | Team | Channel | Escalation |
|---------------|------|---------|------------|
| web-* | web | #uptime-web | PagerDuty |
| api-* | api | #uptime-api | PagerDuty |
| ssl-* | ssl | #uptime-ssl | Opsgenie |
| dns-* | web | #uptime-dns | PagerDuty |

### Route Statistics
| Route | Alerts/Day | Ack Rate | MTTR |
|-------|------------|----------|------|
| web | 45 | 98% | 12min |
| api | 67 | 95% | 18min |
| ssl | 234 | 89% | 25min |
| dns | 12 | 100% | 8min |

### Routing Gaps
| Alert | Current Route | Suggested |
|-------|---------------|-----------|
| SSL_EXPIRING | web | ssl |
| KEYWORD_MISSING | web | api |
| DNS_FAIL | api | web |

### Schedule-Based Routing
| Time | Primary | Backup |
|------|---------|--------|
| Weekday | On-call | Team lead |
| Weekend | Senior eng | Escalation |
| Holiday | Skeleton | Full team |`,
  },
  {
    question: "Analyze alert acknowledgment patterns",
    answer: `## Alert Acknowledgment Analysis

### Ack Statistics
| Time Period | Avg Ack Time | Ack Rate |
|-------------|--------------|----------|
| Business hours | 2.3min | 98% |
| After hours | 8.5min | 92% |
| Weekends | 12min | 85% |

### Team Performance
| Team | Avg Ack | Rate | Trend |
|------|---------|------|-------|
| web | 1.8min | 99% | Improving |
| api | 3.2min | 96% | Stable |
| ssl | 5.5min | 89% | Declining |
| dns | 1.2min | 100% | Best |

### Unacked Alert Analysis
| Duration | Count | % |
|----------|-------|---|
| <5min | 0 | 0% |
| 5-15min | 12 | 2% |
| 15-30min | 5 | 1% |
| >30min | 2 | 0.4% |

### Improvement Actions
1. Add reminder at 3min for Critical
2. Auto-escalate at 5min if unacked
3. Review platform team on-call schedule`,
  },
  {
    question: "Show alert dependency mapping",
    answer: `## Alert Dependencies

### Dependency Tree
| Primary Alert | Dependent Alerts | Suppression |
|---------------|------------------|-------------|
| PRIMARY_DNS_DOWN | 12 alerts | Auto-suppress |
| UPSTREAM_CDN_OUTAGE | 8 alerts | Auto-suppress |
| ORIGIN_UNREACHABLE | 5 alerts | Auto-suppress |

### Dependency Chains
PRIMARY_DNS_DOWN
├── CONNECT_TIMEOUT (suppressed)
├── MONITOR_DOWN (suppressed)
├── STATUS_PAGE_DEGRADED (suppressed)
└── NOTIFICATION_QUEUE_FULL (suppressed)

### Dependency Statistics
| Metric | Value |
|--------|-------|
| Mapped dependencies | 156 |
| Auto-suppress rate | 78% |
| False suppressions | 2% |

### Unmapped Dependencies
| Alert Pair | Correlation | Action |
|------------|-------------|--------|
| CONNECT_TIMEOUT → MONITOR_DOWN | 0.89 | Map |
| SSL_HANDSHAKE → MONITOR_DOWN | 0.92 | Map |
| RESPONSE_TIME_HIGH → CONNECT_TIMEOUT | 0.76 | Review |

### Recommendations
1. Map CONNECT_TIMEOUT → MONITOR_DOWN dependency
2. Add SSL_HANDSHAKE as MONITOR_DOWN parent`,
  },
  {
    question: "Analyze alert escalation effectiveness",
    answer: `## Escalation Effectiveness

### Escalation Statistics
| Level | Escalations | Avg Time | Resolution |
|-------|-------------|----------|------------|
| L1 → L2 | 234/mo | 15min | 67% |
| L2 → L3 | 78/mo | 30min | 89% |
| L3 → Management | 12/mo | 1hr | 100% |

### Escalation Reasons
| Reason | Count | % |
|--------|-------|---|
| Timeout | 156 | 50% |
| Skill gap | 89 | 28% |
| Severity upgrade | 45 | 14% |
| Resource needed | 24 | 8% |

### De-escalation Stats
| Metric | Value |
|--------|-------|
| De-escalated | 23% |
| False escalations | 8% |
| Avg resolution level | L1.4 |

### Optimization Opportunities
| Issue | Current | Proposed | Impact |
|-------|---------|----------|--------|
| Timeout too short | 10min | 15min | -20% false |
| Wrong L1 skills | - | Training | -15% escalations |
| Missing runbooks | 45% | 90% | -25% L2 |

### Recommendations
1. Extend L1 timeout to 15 minutes
2. Create runbooks for top 10 alerts
3. Train L1 on DNS/SSL troubleshooting`,
  },
  {
    question: "Show alert audit trail",
    answer: `## Alert Audit Trail

### Recent Alert Activity
| Time | Alert | Action | User |
|------|-------|--------|------|
| 14:30 | MONITOR_DOWN | Acked | john@ops |
| 14:28 | KEYWORD_MISSING | Silenced | jane@dev |
| 14:25 | RESPONSE_TIME_P99 | Resolved | auto |
| 14:20 | SSL_EXPIRING | Escalated | system |

### Configuration Changes
| Date | Change | User | Impact |
|------|--------|------|--------|
| Jan 28 | Threshold: 80→85% | admin | -15% alerts |
| Jan 25 | New rule: GC_PAUSE | devops | +12 alerts/day |
| Jan 22 | Route: security | ops | Improved MTTR |

### Audit Statistics
| Period | Config Changes | Silences | Acks |
|--------|----------------|----------|------|
| Today | 3 | 12 | 156 |
| This Week | 15 | 67 | 1,234 |
| This Month | 45 | 234 | 5,678 |

### Compliance
- All changes require approval: Yes
- Audit log retention: 90 days
- Last audit review: Jan 15, 2025`,
  },
];

export const ALERTS_CONVERSATION_TITLES = [
  "Alert fatigue analysis for on-call team",
  "Critical alert correlation study",
  "False positive rate investigation",
  "Alert threshold optimization",
  "Escalation pattern analysis",
  "On-call metrics review",
  "Alert routing configuration",
  "Maintenance window planning",
  "Alert deduplication tuning",
  "Runbook coverage audit",
];

// ==================== ALERT RULES CONTEXT ====================

export const ALERT_RULES_MOCK_DATA: MockQA[] = [
  {
    question: "Show me all active alert rules",
    answer: `## Alert Rules Overview

### Summary
| Status | Count | Coverage |
|--------|-------|----------|
| Active | 47 | ✅ |
| Inactive | 8 | ⏸ Disabled |
| Draft | 3 | 📝 Pending review |
| **Total** | **58** | |

### Rules by Category
| Category | Active Rules | Firing | Silenced |
|----------|-------------|--------|----------|
| Availability | 18 | 3 | 0 |
| Performance | 14 | 2 | 1 |
| SSL/Certificate | 8 | 1 | 2 |
| DNS | 7 | 0 | 0 |

### Recently Modified Rules
| Rule | Changed | By | Change |
|------|---------|-----|--------|
| ResponseTimeHigh | 2h ago | john.admin | Threshold 500ms→800ms |
| MonitorDown | 1d ago | sarah.devops | Added runbook URL |
| SSLExpiringSoon | 3d ago | mike.sre | Warn window 14d→30d |
| KeywordMissing | 5d ago | ci-cd-bot | Added region label filter |

### Top Firing Rules (Last 24h)
| Rule | Fires | Severity | False Positive Rate |
|------|-------|----------|---------------------|
| ResponseTimeHigh | 23 | Warning | 41% |
| KeywordMissing | 18 | Warning | 28% |
| MonitorDown | 9 | Critical | 11% |
| SSLExpiringSoon | 7 | Warning | 86% ⚠️ |
| DNSResolutionFailed | 5 | High | 20% |

> ⚠️ **SSLExpiringSoon** has an 86% false positive rate — recommend narrowing the warn window from 30d → 14d.`,
  },
  {
    question: "How do I create a new alert rule?",
    answer: `## Creating Alert Rules

### Via UI
1. Navigate to **Alerts → Rules**
2. Click **+ New Rule**
3. Fill in rule details:
   - **Name**: descriptive, kebab-case (e.g., \`monitor-down-telemetryflow\`)
   - **Severity**: Critical / High / Warning / Info
   - **Source type**: \`uptime\` or \`status-page\`
   - **Condition**: metric + comparator + threshold (e.g. consecutive failed checks, response time, SSL days)
   - **For**: duration / consecutive checks before firing (e.g., \`3 checks\`)
   - **Labels**: \`team\`, \`monitor\`, \`check_type\`
   - **Annotations**: \`summary\`, \`description\`, \`runbook\`
4. Configure **notification channels**
5. Set **silencing rules** (optional)
6. Click **Test Rule** to preview firing behavior
7. Click **Save & Activate**

### Via API
\`\`\`bash
curl -X POST https://api.telemetryflow.id/api/v2/alerts/rules \\
  -H "Authorization: Bearer $TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{
    "name": "monitor-down-telemetryflow",
    "severity": "critical",
    "sourceType": "uptime",
    "condition": "consecutive_failures(monitor=\\"telemetryflow.id\\") >= 3",
    "for": "3 checks",
    "labels": {
      "team": "web",
      "monitor": "telemetryflow.id",
      "check_type": "https"
    },
    "annotations": {
      "summary": "{{ $labels.monitor }} is DOWN ({{ $value }} consecutive failed checks)",
      "description": "HTTPS check for telemetryflow.id failed 3 intervals in a row",
      "runbook": "https://runbooks.telemetryflow.id/monitor-down"
    },
    "channels": ["slack-#alerts-prod", "pagerduty-oncall"],
    "isActive": true
  }'
\`\`\`

### Condition Expression Examples
| Use Case | Expression |
|----------|-----------|
| Monitor down | \`consecutive_failures(monitor="telemetryflow.id") >= 3\` |
| Response time high | \`response_time_p95(monitor="telemetryflow.id") > 800\` |
| SSL expiring | \`ssl_days_remaining(monitor="github.com") < 14\` |
| Keyword missing | \`keyword_present(monitor="demo.telemetryflow.id", keyword="Dashboard") == 0\` |
| DNS failure | \`dns_resolve_failures(monitor="demo.telemetryflow.id")[1h] > 5\` |`,
  },
  {
    question: "Which alert rules have the highest false positive rate?",
    answer: `## False Positive Analysis

### High False Positive Rules (Last 30 Days)
| Rule | Fires | FP Rate | FP Count | Root Cause |
|------|-------|---------|----------|------------|
| SSLExpiringSoon | 234 | 86% | 201 | Warn window too wide (30d) |
| ResponseTimeHigh | 456 | 78% | 356 | No consecutive-check window |
| MonitorDown | 189 | 71% | 134 | Fires during deployments |
| ResponseTimeWarn | 123 | 68% | 84 | Overlaps with ResponseTimeHigh |
| KeywordMissing | 345 | 45% | 155 | Maintenance banners counted |

### Root Cause Breakdown
| Cause | Rules Affected | Fix |
|-------|---------------|-----|
| Threshold too aggressive | 12 rules | Increase by 5-15% |
| No evaluation window | 8 rules | Add \`for: 5m\` |
| No hysteresis | 6 rules | Add resolve threshold |
| Overlapping rules | 4 pairs | Deduplicate or suppress |
| Deployment noise | 5 rules | Add deployment label filter |

### Recommended Fixes
#### SSLExpiringSoon
\`\`\`yaml
# Before
condition: ssl_days_remaining < 30
for: 1 check

# After
condition: ssl_days_remaining < 14
for: 2 checks
\`\`\`

#### ResponseTimeHigh
\`\`\`yaml
# Before
condition: response_time_p95 > 500
for: 1 check

# After
condition: response_time_p95_5m > 800
for: 3 checks
\`\`\`

### Expected Impact After Fixes
| Metric | Before | After | Reduction |
|--------|--------|-------|-----------|
| Total false positives | 930 | 195 | **-79%** |
| On-call pages | 89 | 23 | **-74%** |
| Alert noise score | High | Low | ✅ |`,
  },
  {
    question: "How do I duplicate or clone an existing alert rule?",
    answer: `## Duplicate / Clone Alert Rule

### Why Clone Rules?
- Reuse the same expression with different thresholds for different services
- Create a staging version of a rule for testing before applying to production
- Apply the same rule pattern across multiple teams with different channels

### Clone via UI
1. Navigate to **Alerts → Rules**
2. Find the rule to clone
3. Click the **...** menu → **Clone Rule**
4. A copy is created with name prefix "Copy of ..."
5. Edit the clone: update name, thresholds, labels, and channels
6. Click **Save & Activate**

### Clone via API
\`\`\`bash
curl -X POST https://api.telemetryflow.id/api/v2/alerts/rules/rule-abc123/clone \\
  -H "Authorization: Bearer $TOKEN" \\
  -d '{
    "name": "monitor-down-demo",
    "labels": {
      "team": "web",
      "monitor": "demo.telemetryflow.id"
    }
  }'
\`\`\`

### Clone and Modify Condition
\`\`\`bash
curl -X POST https://api.telemetryflow.id/api/v2/alerts/rules/rule-abc123/clone \\
  -H "Authorization: Bearer $TOKEN" \\
  -d '{
    "name": "monitor-down-demo",
    "condition": "consecutive_failures(monitor=\\"demo.telemetryflow.id\\") >= 3",
    "channels": ["slack-web-team"]
  }'
\`\`\`

### Common Clone Use Cases
| Scenario | What to Change in Clone |
|----------|------------------------|
| New monitor coverage | \`monitor\` label in condition and labels |
| Different threshold | \`condition\` threshold value |
| Different team notification | \`channels\` array |
| Staging monitor | \`check_type\` label + severity downgrade |`,
  },
  {
    question: "How do I disable or enable alert rules?",
    answer: `## Disable and Enable Alert Rules

### Disable a Rule
Disabling a rule stops it from evaluating and firing. The rule config is preserved.

#### Via UI
1. Navigate to **Alerts → Rules**
2. Find the rule
3. Click the toggle switch to **Disable**
4. Confirm — the rule stops firing immediately

#### Via API
\`\`\`bash
curl -X PATCH https://api.telemetryflow.id/api/v2/alerts/rules/rule-abc123 \\
  -H "Authorization: Bearer $TOKEN" \\
  -d '{ "isActive": false }'
\`\`\`

### Enable a Rule
\`\`\`bash
curl -X PATCH https://api.telemetryflow.id/api/v2/alerts/rules/rule-abc123 \\
  -H "Authorization: Bearer $TOKEN" \\
  -d '{ "isActive": true }'
\`\`\`

### Bulk Enable / Disable
\`\`\`bash
# Disable multiple rules at once
curl -X POST https://api.telemetryflow.id/api/v2/alerts/rules/bulk \\
  -H "Authorization: Bearer $TOKEN" \\
  -d '{
    "action": "disable",
    "ruleIds": ["rule-abc123", "rule-def456", "rule-ghi789"]
  }'
\`\`\`

### When to Disable vs Delete
| Situation | Action |
|-----------|--------|
| Temporary maintenance window | Disable (re-enable after) |
| Rule under review | Disable |
| Rule is permanently obsolete | Delete |
| Testing new threshold | Disable old rule, create new one |

### Currently Disabled Rules (8)
| Rule | Disabled By | Disabled Since | Reason |
|------|------------|----------------|--------|
| OldSSLWarnAlert | john.admin | 7d ago | Superseded by new rule |
| StagingResponseTime | ci-cd-bot | 2d ago | Maintenance |`,
  },
  {
    question: "How do I configure rule evaluation frequency?",
    answer: `## Alert Rule Evaluation Frequency

### What Is Evaluation Frequency?
Evaluation frequency determines how often the alert condition is evaluated against incoming check results. Lower interval = faster detection, more check traffic.

### Current Evaluation Settings
| Rule Group | Interval | Rules | Notes |
|-----------|---------|-------|-------|
| critical-rules | 30s | 8 | High-priority monitors — frequent evaluation |
| availability-rules | 1m | 18 | Standard uptime/down checks |
| performance-rules | 2m | 14 | Response-time and latency checks |
| ssl-rules | 1m | 8 | Certificate expiry and validity checks |
| informational-rules | 5m | 9 | Low-priority, infrequent |

### Set Evaluation Interval Per Rule Group
\`\`\`bash
curl -X PATCH https://api.telemetryflow.id/api/v2/alerts/rule-groups/critical-rules \\
  -H "Authorization: Bearer $TOKEN" \\
  -d '{ "evaluationInterval": "30s" }'
\`\`\`

### Supported Intervals
| Interval | Use Case |
|----------|---------|
| \`15s\` | Critical SLA rules (use sparingly) |
| \`30s\` | Critical / P1 rules |
| \`1m\` | Standard availability rules |
| \`2m\` | Performance / response-time rules |
| \`5m\` | Informational / low-priority rules |

### Balance: Speed vs. Cost
| Interval | ClickHouse Queries/day (per rule) | Notes |
|----------|----------------------------------|-------|
| 15s | 5,760 | Very high — use for critical only |
| 30s | 2,880 | High — acceptable for P1 |
| 1m | 1,440 | Standard |
| 5m | 288 | Low — good for informational |

> Evaluation frequency must be at least 2x the \`for\` duration to be meaningful. E.g., if \`for: 5m\`, set interval to \`1m\` or \`2m\`.`,
  },
  {
    question: "How do I test an alert rule with a dry-run?",
    answer: `## Alert Rule Dry-Run Testing

### What Is a Dry-Run?
A dry-run evaluates the alert condition against real check history without sending notifications. It shows you whether the rule would currently fire and why.

### Run a Dry-Run Test
#### Via UI
1. Navigate to **Alerts → Rules → [Rule Name]**
2. Click **Test Rule**
3. Select time range for evaluation: e.g., Last 1 hour
4. Click **Run Test**
5. Results show: firing status, current value, threshold comparison

#### Via API
\`\`\`bash
curl -X POST https://api.telemetryflow.id/api/v2/alerts/rules/rule-abc123/test \\
  -H "Authorization: Bearer $TOKEN" \\
  -d '{
    "from": "2026-03-01T08:00:00Z",
    "to": "2026-03-01T09:00:00Z"
  }'
\`\`\`

### Dry-Run Response
\`\`\`json
{
  "ruleId": "rule-abc123",
  "status": "firing",
  "currentValue": 0.023,
  "threshold": 0.01,
  "exceedsThreshold": true,
  "forDuration": "2m",
  "wouldFire": true,
  "timeline": [
    { "timestamp": "2026-03-01T08:45:00Z", "value": 0.024, "state": "firing" },
    { "timestamp": "2026-03-01T08:44:00Z", "value": 0.019, "state": "firing" },
    { "timestamp": "2026-03-01T08:43:00Z", "value": 0.007, "state": "ok" }
  ],
  "notificationsWouldSend": ["slack-#alerts-prod", "pagerduty-oncall"],
  "dryRun": true
}
\`\`\`

### Test New Rules Before Creating
\`\`\`bash
curl -X POST https://api.telemetryflow.id/api/v2/alerts/rules/test-condition \\
  -H "Authorization: Bearer $TOKEN" \\
  -d '{
    "condition": "response_time_p95(monitor=\\"telemetryflow.id\\") > 800",
    "for": "3 checks",
    "from": "2026-03-01T00:00:00Z",
    "to": "2026-03-01T09:00:00Z"
  }'
\`\`\``,
  },
  {
    question: "How do I create multi-condition alert rules?",
    answer: `## Multi-Condition Alert Rules

### Why Multi-Condition Rules?
Single-signal rules have high false positive rates. Combining conditions reduces noise:
- Down from multiple regions → more likely a real outage, not a probe glitch
- Response time high AND keyword missing → genuine degradation, not a slow probe

### AND Conditions (Both Must Be True)
\`\`\`bash
curl -X POST https://api.telemetryflow.id/api/v2/alerts/rules \\
  -H "Authorization: Bearer $TOKEN" \\
  -d '{
    "name": "degradation-telemetryflow",
    "severity": "critical",
    "sourceType": "uptime",
    "condition": "response_time_p95(monitor=\\"telemetryflow.id\\") > 800 AND keyword_present(monitor=\\"telemetryflow.id\\", keyword=\\"Dashboard\\") == 0",
    "for": "2 checks",
    "labels": { "monitor": "telemetryflow.id", "check_type": "https" }
  }'
\`\`\`

### OR Conditions (Either Triggers)
\`\`\`
(consecutive_failures > 3) OR (response_time_p99 > 2000)
\`\`\`

### Multi-Region Correlation
\`\`\`
# Alert only when the monitor is down from more than one region
down_regions(monitor="telemetryflow.id") >= 2
AND consecutive_failures(monitor="telemetryflow.id") >= 2
\`\`\`
This prevents false alerts from a single flaky probe location.

### Condition Examples
| Pattern | Expression |
|---------|-----------|
| Down AND multi-region | \`consecutive_failures >= 3 AND down_regions >= 2\` |
| Slow AND keyword gone | \`response_time_p95 > 800 AND keyword_present == 0\` |
| P99 OR failure count | \`response_time_p99 > 2000 OR consecutive_failures >= 3\` |
| SSL soon AND still valid | \`ssl_days_remaining < 14 AND ssl_valid == 1\` |

### Alert Grouping for Multi-Conditions
Labels (\`monitor\`, \`check_type\`, \`team\`) group related multi-condition alerts into a single incident in PagerDuty or OpsGenie.`,
  },
  {
    question: "How do I import and export alert rules?",
    answer: `## Alert Rule Import and Export

### Export Alert Rules

#### Export All Rules (JSON)
\`\`\`bash
curl https://api.telemetryflow.id/api/v2/alerts/rules/export \\
  -H "Authorization: Bearer $TOKEN" \\
  -o alert-rules-backup.json
\`\`\`

#### Export Filtered (by team or monitor)
\`\`\`bash
curl "https://api.telemetryflow.id/api/v2/alerts/rules/export?team=web&format=json" \\
  -H "Authorization: Bearer $TOKEN" \\
  -o web-rules.json
\`\`\`

#### Export as YAML
\`\`\`bash
curl "https://api.telemetryflow.id/api/v2/alerts/rules/export?format=yaml" \\
  -H "Authorization: Bearer $TOKEN" \\
  -o alert-rules.yaml
\`\`\`

### Import Alert Rules
\`\`\`bash
curl -X POST https://api.telemetryflow.id/api/v2/alerts/rules/import \\
  -H "Authorization: Bearer $TOKEN" \\
  -H "Content-Type: application/json" \\
  -d @alert-rules-backup.json
\`\`\`

### Import Options
| Option | Behavior |
|--------|---------|
| \`mode: "merge"\` | Add new rules, skip existing (default) |
| \`mode: "overwrite"\` | Replace existing rules with same name |
| \`mode: "dry-run"\` | Preview what would be imported without applying |
| \`activate: false\` | Import rules as inactive (requires manual enable) |

### Export Format (JSON)
\`\`\`json
{
  "version": "2.0",
  "exportedAt": "2026-03-01T09:00:00Z",
  "rules": [
    {
      "name": "monitor-down-telemetryflow",
      "severity": "critical",
      "condition": "...",
      "for": "3 checks",
      "labels": { "team": "web" },
      "annotations": { "summary": "...", "runbook": "..." },
      "channels": ["slack-#alerts-prod"]
    }
  ]
}
\`\`\``,
  },
  {
    question: "How do I view alert rule version history?",
    answer: `## Alert Rule Version History

### What Is Version History?
Every change to an alert rule is recorded: condition edits, threshold changes, label updates, channel modifications. You can view the full history and revert to previous versions.

### View Version History
#### Via UI
1. Navigate to **Alerts → Rules → [Rule Name]**
2. Click the **History** tab
3. Browse the list of versions with author and timestamp
4. Click **View Diff** to see what changed
5. Click **Restore** to revert to a previous version

#### Via API
\`\`\`bash
curl "https://api.telemetryflow.id/api/v2/alerts/rules/rule-abc123/history" \\
  -H "Authorization: Bearer $TOKEN"
\`\`\`

### Sample History Response
\`\`\`json
[
  {
    "version": 5,
    "changedBy": "john.admin",
    "changedAt": "2026-03-01T08:30:00Z",
    "changes": {
      "condition": { "from": "response_time_p95 > 500", "to": "response_time_p95 > 800" },
      "for": { "from": "1 check", "to": "3 checks" }
    }
  },
  {
    "version": 4,
    "changedBy": "sarah.devops",
    "changedAt": "2026-02-28T14:20:00Z",
    "changes": {
      "annotations.runbook": { "from": null, "to": "https://runbooks.../response-time-high" }
    }
  }
]
\`\`\`

### Revert to Previous Version
\`\`\`bash
curl -X POST https://api.telemetryflow.id/api/v2/alerts/rules/rule-abc123/history/4/restore \\
  -H "Authorization: Bearer $TOKEN"
\`\`\`

### Version Retention
| Setting | Value |
|---------|-------|
| Versions retained | Last 50 versions per rule |
| Retention period | 1 year |
| Who can view | Any user with alert rule read access |
| Who can restore | Alert rule editors and Org Admins |`,
  },
];

export const ALERT_RULES_CONVERSATION_TITLES: string[] = [
  "Active alert rules overview",
  "Create new alert rule",
  "False positive rate reduction",
  "Duplicate and clone alert rules",
  "Disable and enable rules",
  "Rule evaluation frequency",
  "Dry-run rule testing",
  "Multi-condition alert rules",
  "Import and export rules",
  "Rule version history",
];
