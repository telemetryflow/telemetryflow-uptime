// =============================================================================
// i18n Locale — العربية (Arabic) — RTL
// Thin aggregator: composes per-module locale files.
// =============================================================================

import topbar from './ar/topbar'
import time from './ar/time'
import auth from './ar/auth'
import user from './ar/user'
import page from './ar/page'
import nav from './ar/nav'
import common from './ar/common'
import iam from './ar/iam'
import tenancy from './ar/tenancy'
import alerts from './ar/alerts'
import account from './ar/account'
import audit from './ar/audit'
import ai from './ar/ai'
import settings from './ar/settings'
import monitoringUptime from './ar/monitoring-uptime'
import monitoringStatusPage from './ar/monitoring-status-page'
import shared from './ar/shared'
import errors from './ar/errors'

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
