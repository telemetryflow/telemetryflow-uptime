/**
 * Status Page alert rule templates (evaluated against PostgreSQL).
 *
 * Metrics:
 *   - status_page_open_incidents   unresolved (non-maintenance) incidents
 *   - status_page_outage_pages     status pages reporting partial/major outage
 */

import {
  AlertRuleCategory,
  AlertRuleTemplate,
  AlertSourceType,
  DefaultDurations,
  DefaultThresholds,
  RuleCategory,
} from "../../types";
import { AlertRuleBuilder } from "../../utils/rule-builder";
import { ConditionBuilder } from "../../utils/condition-builder";

const SOURCE = "TelemetryFlow Uptime";

export const StatusPageCategory: AlertRuleCategory = {
  metadata: {
    id: RuleCategory.STATUS_PAGE,
    name: "Status Pages",
    description: "Incident and outage alerts for public status pages",
    icon: "mdi:page-layout-header",
    ruleCount: 3,
  },
  groups: [
    { id: "incidents", name: "Incidents", description: "Open incident alerts", rules: [] },
    { id: "outages", name: "Outages", description: "Status page outage alerts", rules: [] },
  ],
};

export const StatusPageRules: AlertRuleTemplate[] = [
  AlertRuleBuilder.create("status-page-open-incident")
    .name("Open Incident")
    .description("At least one status-page incident is unresolved")
    .category(RuleCategory.STATUS_PAGE, "incidents")
    .severity("warning")
    .sourceType(AlertSourceType.STATUS_PAGE)
    .condition(
      ConditionBuilder.create()
        .metric("status_page_open_incidents")
        .last()
        .gte(DefaultThresholds.OPEN_INCIDENTS_WARNING)
        .duration(DefaultDurations.SHORT)
        .build(),
    )
    .labels({ component: "status-page", type: "incident" })
    .annotations({
      summary: "Open incident on {{ $labels.status_page }}",
      description: "{{ $value }} unresolved incident(s)",
    })
    .source(SOURCE)
    .build(),

  AlertRuleBuilder.create("status-page-many-open-incidents")
    .name("Multiple Open Incidents")
    .description("Three or more status-page incidents are unresolved")
    .category(RuleCategory.STATUS_PAGE, "incidents")
    .severity("critical")
    .sourceType(AlertSourceType.STATUS_PAGE)
    .condition(
      ConditionBuilder.create()
        .metric("status_page_open_incidents")
        .last()
        .gte(DefaultThresholds.OPEN_INCIDENTS_CRITICAL)
        .duration(DefaultDurations.SHORT)
        .build(),
    )
    .labels({ component: "status-page", type: "incident" })
    .annotations({
      summary: "Multiple open incidents",
      description: "{{ $value }} unresolved incident(s)",
    })
    .source(SOURCE)
    .build(),

  AlertRuleBuilder.create("status-page-outage")
    .name("Status Page Outage")
    .description("A status page is reporting a partial or major outage")
    .category(RuleCategory.STATUS_PAGE, "outages")
    .severity("critical")
    .sourceType(AlertSourceType.STATUS_PAGE)
    .condition(
      ConditionBuilder.create()
        .metric("status_page_outage_pages")
        .last()
        .gt(0)
        .duration(DefaultDurations.SHORT)
        .build(),
    )
    .labels({ component: "status-page", type: "outage" })
    .annotations({
      summary: "Outage reported on {{ $labels.status_page }}",
      description: "{{ $value }} status page(s) report an outage",
    })
    .source(SOURCE)
    .build(),
];
