// =============================================================================
// i18n Locale — Traditional Chinese (ZH-TW)
// Thin aggregator: composes per-module locale files.
// All page headers, subtitles, nav labels, and UI strings.
// =============================================================================

import telemetry from './zh-TW/telemetry'
import topbar from './zh-TW/topbar'
import time from './zh-TW/time'
import auth from './zh-TW/auth'
import user from './zh-TW/user'
import page from './zh-TW/page'
import comingSoon from './zh-TW/comingSoon'
import nav from './zh-TW/nav'
import common from './zh-TW/common'
import iam from './zh-TW/iam'
import tenancy from './zh-TW/tenancy'
import alerts from './zh-TW/alerts'
import operations from './zh-TW/operations'
import reports from './zh-TW/reports'
import account from './zh-TW/account'
import home from './zh-TW/home'
import dashboards from './zh-TW/dashboards'
import audit from './zh-TW/audit'
import ai from './zh-TW/ai'
import aiObs from './zh-TW/ai-obs'
import cardinality from './zh-TW/cardinality'
import rum from './zh-TW/rum'
import aiIntelligence from './zh-TW/ai-intelligence'
import network from './zh-TW/network'
import firewall from './zh-TW/firewall'
import ot from './zh-TW/ot'
import settings from './zh-TW/settings'
import monitoringCache from './zh-TW/monitoring-cache'
import monitoringInfra from './zh-TW/monitoring-infra'
import monitoringUptime from './zh-TW/monitoring-uptime'
import monitoringAgent from './zh-TW/monitoring-agent'
import monitoringServiceMap from './zh-TW/monitoring-service-map'
import monitoringServiceIntelligence from './zh-TW/monitoring-service-intelligence'
import monitoringNetworkMap from './zh-TW/monitoring-network-map'
import monitoringStatusPage from './zh-TW/monitoring-status-page'
import monitoringQueue from './zh-TW/monitoring-queue'
import monitoringKubernetes from './zh-TW/monitoring-kubernetes'
import monitoringDatabase from './zh-TW/monitoring-database'
import errors from './zh-TW/errors'

import monitoringErrorTracking from './zh-TW/monitoring-error-tracking'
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
