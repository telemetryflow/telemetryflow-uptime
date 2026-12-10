// =============================================================================
// i18n Locale — Bahasa Indonesia
// Thin aggregator: composes per-module locale files.
// =============================================================================

import topbar from './id/topbar'
import time from './id/time'
import auth from './id/auth'
import user from './id/user'
import page from './id/page'
import nav from './id/nav'
import common from './id/common'
import iam from './id/iam'
import tenancy from './id/tenancy'
import alerts from './id/alerts'
import account from './id/account'
import audit from './id/audit'
import ai from './id/ai'
import settings from './id/settings'
import monitoringUptime from './id/monitoring-uptime'
import monitoringStatusPage from './id/monitoring-status-page'
import shared from './id/shared'
import errors from './id/errors'

export default {
  ...topbar,
  ...time,
  ...auth,
  ...user,
  ...page,
  ...nav,
  ...common,
  ...iam,
  ...tenancy,
  ...alerts,
  ...account,
  ...audit,
  ...ai,
  ...settings,
  ...monitoringUptime,
  ...monitoringStatusPage,
  ...shared,
  ...errors,
}
