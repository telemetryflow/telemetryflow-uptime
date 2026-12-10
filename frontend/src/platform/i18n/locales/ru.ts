// =============================================================================
// i18n Locale — Russian (RU)
// Thin aggregator: composes per-module locale files.
// All page headers, subtitles, nav labels, and UI strings.
// =============================================================================

import telemetry from './ru/telemetry'
import topbar from './ru/topbar'
import time from './ru/time'
import auth from './ru/auth'
import user from './ru/user'
import page from './ru/page'
import comingSoon from './ru/comingSoon'
import nav from './ru/nav'
import common from './ru/common'
import iam from './ru/iam'
import tenancy from './ru/tenancy'
import alerts from './ru/alerts'
import operations from './ru/operations'
import reports from './ru/reports'
import account from './ru/account'
import home from './ru/home'
import dashboards from './ru/dashboards'
import audit from './ru/audit'
import ai from './ru/ai'
import aiObs from './ru/ai-obs'
import cardinality from './ru/cardinality'
import rum from './ru/rum'
import aiIntelligence from './ru/ai-intelligence'
import network from './ru/network'
import firewall from './ru/firewall'
import ot from './ru/ot'
import settings from './ru/settings'
import monitoringCache from './ru/monitoring-cache'
import monitoringInfra from './ru/monitoring-infra'
import monitoringUptime from './ru/monitoring-uptime'
import monitoringAgent from './ru/monitoring-agent'
import monitoringServiceMap from './ru/monitoring-service-map'
import monitoringServiceIntelligence from './ru/monitoring-service-intelligence'
import monitoringNetworkMap from './ru/monitoring-network-map'
import monitoringStatusPage from './ru/monitoring-status-page'
import monitoringQueue from './ru/monitoring-queue'
import monitoringKubernetes from './ru/monitoring-kubernetes'
import monitoringDatabase from './ru/monitoring-database'
import errors from './ru/errors'

import monitoringErrorTracking from './ru/monitoring-error-tracking'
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
