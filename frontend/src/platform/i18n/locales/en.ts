// =============================================================================
// i18n Locale — English (EN) — DEFAULT
// Thin aggregator: composes per-module locale files.
// All page headers, subtitles, nav labels, and UI strings.
// =============================================================================

import topbar from './en/topbar'
import time from './en/time'
import auth from './en/auth'
import user from './en/user'
import page from './en/page'
import nav from './en/nav'
import common from './en/common'
import iam from './en/iam'
import tenancy from './en/tenancy'
import alerts from './en/alerts'
import account from './en/account'
import audit from './en/audit'
import ai from './en/ai'
import settings from './en/settings'
import monitoringUptime from './en/monitoring-uptime'
import monitoringStatusPage from './en/monitoring-status-page'
import shared from './en/shared'
import errors from './en/errors'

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
