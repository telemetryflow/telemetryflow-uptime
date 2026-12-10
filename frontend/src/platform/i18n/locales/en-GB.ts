// =============================================================================
// i18n Locale — English (UK) (EN-GB)
// Thin aggregator: composes per-module locale files.
// All page headers, subtitles, nav labels, and UI strings.
// =============================================================================

import telemetry from './en-GB/telemetry'
import topbar from './en-GB/topbar'
import time from './en-GB/time'
import auth from './en-GB/auth'
import user from './en-GB/user'
import page from './en-GB/page'
import comingSoon from './en-GB/comingSoon'
import nav from './en-GB/nav'
import common from './en-GB/common'
import iam from './en-GB/iam'
import tenancy from './en-GB/tenancy'
import alerts from './en-GB/alerts'
import operations from './en-GB/operations'
import reports from './en-GB/reports'
import account from './en-GB/account'
import home from './en-GB/home'
import dashboards from './en-GB/dashboards'
import audit from './en-GB/audit'
import ai from './en-GB/ai'
import aiObs from './en-GB/ai-obs'
import cardinality from './en-GB/cardinality'
import rum from './en-GB/rum'
import aiIntelligence from './en-GB/ai-intelligence'
import network from './en-GB/network'
import firewall from './en-GB/firewall'
import ot from './en-GB/ot'
import settings from './en-GB/settings'
import monitoringCache from './en-GB/monitoring-cache'
import monitoringInfra from './en-GB/monitoring-infra'
import monitoringUptime from './en-GB/monitoring-uptime'
import monitoringAgent from './en-GB/monitoring-agent'
import monitoringServiceMap from './en-GB/monitoring-service-map'
import monitoringServiceIntelligence from './en-GB/monitoring-service-intelligence'
import monitoringNetworkMap from './en-GB/monitoring-network-map'
import monitoringStatusPage from './en-GB/monitoring-status-page'
import monitoringQueue from './en-GB/monitoring-queue'
import monitoringKubernetes from './en-GB/monitoring-kubernetes'
import monitoringDatabase from './en-GB/monitoring-database'
import errors from './en-GB/errors'

import monitoringErrorTracking from './en-GB/monitoring-error-tracking'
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
