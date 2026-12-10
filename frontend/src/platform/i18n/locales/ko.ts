// =============================================================================
// i18n Locale — Korean (KO)
// Thin aggregator: composes per-module locale files.
// All page headers, subtitles, nav labels, and UI strings.
// =============================================================================

import telemetry from './ko/telemetry'
import topbar from './ko/topbar'
import time from './ko/time'
import auth from './ko/auth'
import user from './ko/user'
import page from './ko/page'
import comingSoon from './ko/comingSoon'
import nav from './ko/nav'
import common from './ko/common'
import iam from './ko/iam'
import tenancy from './ko/tenancy'
import alerts from './ko/alerts'
import operations from './ko/operations'
import reports from './ko/reports'
import account from './ko/account'
import home from './ko/home'
import dashboards from './ko/dashboards'
import audit from './ko/audit'
import ai from './ko/ai'
import aiObs from './ko/ai-obs'
import cardinality from './ko/cardinality'
import rum from './ko/rum'
import aiIntelligence from './ko/ai-intelligence'
import network from './ko/network'
import firewall from './ko/firewall'
import ot from './ko/ot'
import settings from './ko/settings'
import monitoringCache from './ko/monitoring-cache'
import monitoringInfra from './ko/monitoring-infra'
import monitoringUptime from './ko/monitoring-uptime'
import monitoringAgent from './ko/monitoring-agent'
import monitoringServiceMap from './ko/monitoring-service-map'
import monitoringServiceIntelligence from './ko/monitoring-service-intelligence'
import monitoringNetworkMap from './ko/monitoring-network-map'
import monitoringStatusPage from './ko/monitoring-status-page'
import monitoringQueue from './ko/monitoring-queue'
import monitoringKubernetes from './ko/monitoring-kubernetes'
import monitoringDatabase from './ko/monitoring-database'
import errors from './ko/errors'

import monitoringErrorTracking from './ko/monitoring-error-tracking'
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
