// =============================================================================
// i18n Locale — Russian (RU)
// Thin aggregator: composes per-module locale files.
// All page headers, subtitles, nav labels, and UI strings.
// =============================================================================

import topbar from './ru/topbar'
import time from './ru/time'
import auth from './ru/auth'
import user from './ru/user'
import page from './ru/page'
import nav from './ru/nav'
import common from './ru/common'
import iam from './ru/iam'
import tenancy from './ru/tenancy'
import alerts from './ru/alerts'
import account from './ru/account'
import audit from './ru/audit'
import ai from './ru/ai'
import settings from './ru/settings'
import monitoringUptime from './ru/monitoring-uptime'
import monitoringStatusPage from './ru/monitoring-status-page'
import shared from './ru/shared'
import errors from './ru/errors'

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
