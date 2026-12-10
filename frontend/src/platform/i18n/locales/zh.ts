// =============================================================================
// i18n Locale — Simplified Chinese (ZH)
// Thin aggregator: composes per-module locale files.
// All page headers, subtitles, nav labels, and UI strings.
// =============================================================================

import telemetry from './zh/telemetry'
import topbar from './zh/topbar'
import time from './zh/time'
import auth from './zh/auth'
import user from './zh/user'
import page from './zh/page'
import comingSoon from './zh/comingSoon'
import nav from './zh/nav'
import common from './zh/common'
import iam from './zh/iam'
import tenancy from './zh/tenancy'
import alerts from './zh/alerts'
import operations from './zh/operations'
import reports from './zh/reports'
import account from './zh/account'
import home from './zh/home'
import dashboards from './zh/dashboards'
import audit from './zh/audit'
import ai from './zh/ai'
import aiObs from './zh/ai-obs'
import cardinality from './zh/cardinality'
import rum from './zh/rum'
import aiIntelligence from './zh/ai-intelligence'
import network from './zh/network'
import firewall from './zh/firewall'
import ot from './zh/ot'
import settings from './zh/settings'
import monitoringCache from './zh/monitoring-cache'
import monitoringInfra from './zh/monitoring-infra'
import monitoringUptime from './zh/monitoring-uptime'
import monitoringAgent from './zh/monitoring-agent'
import monitoringServiceMap from './zh/monitoring-service-map'
import monitoringServiceIntelligence from './zh/monitoring-service-intelligence'
import monitoringNetworkMap from './zh/monitoring-network-map'
import monitoringStatusPage from './zh/monitoring-status-page'
import monitoringQueue from './zh/monitoring-queue'
import monitoringKubernetes from './zh/monitoring-kubernetes'
import monitoringDatabase from './zh/monitoring-database'
import errors from './zh/errors'

import monitoringErrorTracking from './zh/monitoring-error-tracking'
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
