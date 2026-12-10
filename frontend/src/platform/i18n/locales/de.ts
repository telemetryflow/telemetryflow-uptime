// =============================================================================
// i18n Locale — German (DE)
// Thin aggregator: composes per-module locale files.
// All page headers, subtitles, nav labels, and UI strings.
// =============================================================================

import topbar from './de/topbar'
import time from './de/time'
import auth from './de/auth'
import user from './de/user'
import page from './de/page'
import nav from './de/nav'
import common from './de/common'
import iam from './de/iam'
import tenancy from './de/tenancy'
import alerts from './de/alerts'
import account from './de/account'
import audit from './de/audit'
import ai from './de/ai'
import settings from './de/settings'
import monitoringUptime from './de/monitoring-uptime'
import monitoringStatusPage from './de/monitoring-status-page'
import shared from './de/shared'
import errors from './de/errors'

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
