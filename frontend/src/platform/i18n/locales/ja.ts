// =============================================================================
// i18n Locale — Japanese (JA)
// Thin aggregator: composes per-module locale files.
// All page headers, subtitles, nav labels, and UI strings.
// =============================================================================

import telemetry from './ja/telemetry'
import topbar from './ja/topbar'
import time from './ja/time'
import auth from './ja/auth'
import user from './ja/user'
import page from './ja/page'
import comingSoon from './ja/comingSoon'
import nav from './ja/nav'
import common from './ja/common'
import iam from './ja/iam'
import tenancy from './ja/tenancy'
import alerts from './ja/alerts'
import operations from './ja/operations'
import reports from './ja/reports'
import account from './ja/account'
import home from './ja/home'
import dashboards from './ja/dashboards'
import audit from './ja/audit'
import ai from './ja/ai'
import aiObs from './ja/ai-obs'
import cardinality from './ja/cardinality'
import rum from './ja/rum'
import aiIntelligence from './ja/ai-intelligence'
import network from './ja/network'
import firewall from './ja/firewall'
import ot from './ja/ot'
import settings from './ja/settings'
import monitoringCache from './ja/monitoring-cache'
import monitoringInfra from './ja/monitoring-infra'
import monitoringUptime from './ja/monitoring-uptime'
import monitoringAgent from './ja/monitoring-agent'
import monitoringServiceMap from './ja/monitoring-service-map'
import monitoringServiceIntelligence from './ja/monitoring-service-intelligence'
import monitoringNetworkMap from './ja/monitoring-network-map'
import monitoringStatusPage from './ja/monitoring-status-page'
import monitoringQueue from './ja/monitoring-queue'
import monitoringKubernetes from './ja/monitoring-kubernetes'
import monitoringDatabase from './ja/monitoring-database'
import errors from './ja/errors'

import monitoringErrorTracking from './ja/monitoring-error-tracking'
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
