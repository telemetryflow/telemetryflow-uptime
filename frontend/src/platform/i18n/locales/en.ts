// =============================================================================
// i18n Locale — English (EN) — DEFAULT
// Thin aggregator: composes per-module locale files.
// All page headers, subtitles, nav labels, and UI strings.
// =============================================================================

import telemetry from './en/telemetry'
import topbar from './en/topbar'
import time from './en/time'
import auth from './en/auth'
import user from './en/user'
import page from './en/page'
import comingSoon from './en/comingSoon'
import nav from './en/nav'
import common from './en/common'
import iam from './en/iam'
import tenancy from './en/tenancy'
import alerts from './en/alerts'
import operations from './en/operations'
import reports from './en/reports'
import account from './en/account'
import home from './en/home'
import dashboards from './en/dashboards'
import audit from './en/audit'
import ai from './en/ai'
import aiObs from './en/ai-obs'
import cardinality from './en/cardinality'
import rum from './en/rum'
import aiIntelligence from './en/ai-intelligence'
import network from './en/network'
import firewall from './en/firewall'
import ot from './en/ot'
import settings from './en/settings'
import monitoringCache from './en/monitoring-cache'
import monitoringInfra from './en/monitoring-infra'
import monitoringUptime from './en/monitoring-uptime'
import monitoringAgent from './en/monitoring-agent'
import monitoringServiceMap from './en/monitoring-service-map'
import monitoringServiceIntelligence from './en/monitoring-service-intelligence'
import monitoringNetworkMap from './en/monitoring-network-map'
import monitoringStatusPage from './en/monitoring-status-page'
import monitoringQueue from './en/monitoring-queue'
import monitoringKubernetes from './en/monitoring-kubernetes'
import monitoringDatabase from './en/monitoring-database'
import errors from './en/errors'

import monitoringErrorTracking from './en/monitoring-error-tracking'
export default {
  ...telemetry,
  ...topbar,
  ...time,
  ...auth,
  ...user,
  ...page,
  ...comingSoon,
  ...nav,
  ...common,
  ...iam,
  ...tenancy,
  ...alerts,
  ...operations,
  ...reports,
  ...account,
  ...home,
  ...dashboards,
  ...audit,
  ...ai,
  ...aiObs,
  ...cardinality,
  ...rum,
  ...aiIntelligence,
  ...network,
  ...firewall,
  ...ot,
  ...settings,
  ...monitoringCache,
  ...monitoringInfra,
  ...monitoringUptime,
  ...monitoringAgent,
  ...monitoringServiceMap,
  ...monitoringServiceIntelligence,
  ...monitoringNetworkMap,
  ...monitoringStatusPage,
  ...monitoringQueue,
  ...monitoringKubernetes,
  ...monitoringDatabase,
  ...errors,
  ...monitoringErrorTracking,
}
