// =============================================================================
// i18n Locale — العربية (Arabic) — RTL
// Thin aggregator: composes per-module locale files.
// =============================================================================

import telemetry from './ar/telemetry'
import topbar from './ar/topbar'
import time from './ar/time'
import auth from './ar/auth'
import user from './ar/user'
import page from './ar/page'
import comingSoon from './ar/comingSoon'
import nav from './ar/nav'
import common from './ar/common'
import iam from './ar/iam'
import tenancy from './ar/tenancy'
import alerts from './ar/alerts'
import operations from './ar/operations'
import reports from './ar/reports'
import account from './ar/account'
import home from './ar/home'
import dashboards from './ar/dashboards'
import audit from './ar/audit'
import ai from './ar/ai'
import aiObs from './ar/ai-obs'
import cardinality from './ar/cardinality'
import rum from './ar/rum'
import aiIntelligence from './ar/ai-intelligence'
import network from './ar/network'
import firewall from './ar/firewall'
import ot from './ar/ot'
import settings from './ar/settings'
import monitoringCache from './ar/monitoring-cache'
import monitoringInfra from './ar/monitoring-infra'
import monitoringUptime from './ar/monitoring-uptime'
import monitoringAgent from './ar/monitoring-agent'
import monitoringServiceMap from './ar/monitoring-service-map'
import monitoringServiceIntelligence from './ar/monitoring-service-intelligence'
import monitoringNetworkMap from './ar/monitoring-network-map'
import monitoringStatusPage from './ar/monitoring-status-page'
import monitoringQueue from './ar/monitoring-queue'
import monitoringKubernetes from './ar/monitoring-kubernetes'
import monitoringDatabase from './ar/monitoring-database'
import errors from './ar/errors'

import monitoringErrorTracking from './ar/monitoring-error-tracking'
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
