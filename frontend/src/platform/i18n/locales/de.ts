// =============================================================================
// i18n Locale — German (DE)
// Thin aggregator: composes per-module locale files.
// All page headers, subtitles, nav labels, and UI strings.
// =============================================================================

import telemetry from './de/telemetry'
import topbar from './de/topbar'
import time from './de/time'
import auth from './de/auth'
import user from './de/user'
import page from './de/page'
import comingSoon from './de/comingSoon'
import nav from './de/nav'
import common from './de/common'
import iam from './de/iam'
import tenancy from './de/tenancy'
import alerts from './de/alerts'
import operations from './de/operations'
import reports from './de/reports'
import account from './de/account'
import home from './de/home'
import dashboards from './de/dashboards'
import audit from './de/audit'
import ai from './de/ai'
import aiObs from './de/ai-obs'
import cardinality from './de/cardinality'
import rum from './de/rum'
import aiIntelligence from './de/ai-intelligence'
import network from './de/network'
import firewall from './de/firewall'
import ot from './de/ot'
import settings from './de/settings'
import monitoringCache from './de/monitoring-cache'
import monitoringInfra from './de/monitoring-infra'
import monitoringUptime from './de/monitoring-uptime'
import monitoringAgent from './de/monitoring-agent'
import monitoringServiceMap from './de/monitoring-service-map'
import monitoringServiceIntelligence from './de/monitoring-service-intelligence'
import monitoringNetworkMap from './de/monitoring-network-map'
import monitoringStatusPage from './de/monitoring-status-page'
import monitoringQueue from './de/monitoring-queue'
import monitoringKubernetes from './de/monitoring-kubernetes'
import monitoringDatabase from './de/monitoring-database'
import errors from './de/errors'

import monitoringErrorTracking from './de/monitoring-error-tracking'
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
