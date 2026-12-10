/**
 * Status Page alert rule templates.
 * Mirrors backend `rules-library/categories/status-page`.
 *
 * Metrics:
 *   - status_page_open_incidents   unresolved (non-maintenance) incidents
 *   - status_page_outage_pages     status pages reporting partial/major outage
 */

import type { AlertRuleTemplate, AlertRuleCategory } from "../types";
import {
  RuleCategory,
  AlertSourceType,
  DefaultDurations,
  DefaultIntervals,
  DefaultThresholds,
} from "../types";

const SOURCE = { name: "TelemetryFlow Uptime" };

export const StatusPageCategory: AlertRuleCategory = {
  metadata: {
    id: RuleCategory.STATUS_PAGE,
    name: "Status Pages",
    description: "Incident and outage alerts for public status pages",
    icon: "carbon:report",
    ruleCount: 3,
  },
  groups: [
    { id: "incidents", name: "Incidents", description: "Open incident alerts", rules: [] },
    { id: "outages", name: "Outages", description: "Status page outage alerts", rules: [] },
  ],
};

export const StatusPageRules: AlertRuleTemplate[] = [
  {
    id: "status-page-open-incident",
    name: "Open Incident",
    description: "At least one status-page incident is unresolved",
    category: RuleCategory.STATUS_PAGE,
    subcategory: "incidents",
    severity: "warning",
    sourceType: AlertSourceType.STATUS_PAGE,
    conditions: [
      {
        metric: "status_page_open_incidents",
        aggregation: "last",
        operator: "gte",
        threshold: DefaultThresholds.OPEN_INCIDENTS_WARNING,
        duration: DefaultDurations.SHORT,
      },
    ],
    evaluationInterval: DefaultIntervals.NORMAL,
    forDuration: DefaultDurations.SHORT,
    labels: { component: "status-page", type: "incident" },
    annotations: {
      summary: "Open incident on {{ $labels.status_page }}",
      description: "{{ $value }} unresolved incident(s)",
    },
    enabled: true,
    source: SOURCE,
  },
  {
    id: "status-page-many-open-incidents",
    name: "Multiple Open Incidents",
    description: "Three or more status-page incidents are unresolved",
    category: RuleCategory.STATUS_PAGE,
    subcategory: "incidents",
    severity: "critical",
    sourceType: AlertSourceType.STATUS_PAGE,
    conditions: [
      {
        metric: "status_page_open_incidents",
        aggregation: "last",
        operator: "gte",
        threshold: DefaultThresholds.OPEN_INCIDENTS_CRITICAL,
        duration: DefaultDurations.SHORT,
      },
    ],
    evaluationInterval: DefaultIntervals.NORMAL,
    forDuration: DefaultDurations.SHORT,
    labels: { component: "status-page", type: "incident" },
    annotations: {
      summary: "Multiple open incidents",
      description: "{{ $value }} unresolved incident(s)",
    },
    enabled: true,
    source: SOURCE,
  },
  {
    id: "status-page-outage",
    name: "Status Page Outage",
    description: "A status page is reporting a partial or major outage",
    category: RuleCategory.STATUS_PAGE,
    subcategory: "outages",
    severity: "critical",
    sourceType: AlertSourceType.STATUS_PAGE,
    conditions: [
      { metric: "status_page_outage_pages", aggregation: "last", operator: "gt", threshold: 0, duration: DefaultDurations.SHORT },
    ],
    evaluationInterval: DefaultIntervals.NORMAL,
    forDuration: DefaultDurations.SHORT,
    labels: { component: "status-page", type: "outage" },
    annotations: {
      summary: "Outage reported on {{ $labels.status_page }}",
      description: "{{ $value }} status page(s) report an outage",
    },
    enabled: true,
    source: SOURCE,
  },
];
