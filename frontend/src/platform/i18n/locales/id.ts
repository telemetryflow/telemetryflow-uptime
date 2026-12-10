// =============================================================================
// i18n Locale — Bahasa Indonesia
// Thin aggregator: composes per-module locale files.
// =============================================================================

import telemetry from './id/telemetry'
import topbar from './id/topbar'
import time from './id/time'
import auth from './id/auth'
import user from './id/user'
import page from './id/page'
import comingSoon from './id/comingSoon'
import nav from './id/nav'
import common from './id/common'
import iam from './id/iam'
import tenancy from './id/tenancy'
import alerts from './id/alerts'
import operations from './id/operations'
import reports from './id/reports'
import account from './id/account'
import home from './id/home'
import dashboards from './id/dashboards'
import audit from './id/audit'
import ai from './id/ai'
import aiObs from './id/ai-obs'
import cardinality from './id/cardinality'
import rum from './id/rum'
import aiIntelligence from './id/ai-intelligence'
import network from './id/network'
import firewall from './id/firewall'
import ot from './id/ot'
import settings from './id/settings'
import monitoringCache from './id/monitoring-cache'
import monitoringInfra from './id/monitoring-infra'
import monitoringUptime from './id/monitoring-uptime'
import monitoringAgent from './id/monitoring-agent'
import monitoringServiceMap from './id/monitoring-service-map'
import monitoringServiceIntelligence from './id/monitoring-service-intelligence'
import monitoringNetworkMap from './id/monitoring-network-map'
import monitoringStatusPage from './id/monitoring-status-page'
import monitoringQueue from './id/monitoring-queue'
import monitoringKubernetes from './id/monitoring-kubernetes'
import monitoringDatabase from './id/monitoring-database'
import errors from './id/errors'

import monitoringErrorTracking from './id/monitoring-error-tracking'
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
