// =============================================================================
// i18n Locale — Korean (KO)
// Thin aggregator: composes per-module locale files.
// All page headers, subtitles, nav labels, and UI strings.
// =============================================================================

import topbar from './ko/topbar'
import time from './ko/time'
import auth from './ko/auth'
import user from './ko/user'
import page from './ko/page'
import nav from './ko/nav'
import common from './ko/common'
import iam from './ko/iam'
import tenancy from './ko/tenancy'
import alerts from './ko/alerts'
import account from './ko/account'
import audit from './ko/audit'
import ai from './ko/ai'
import settings from './ko/settings'
import monitoringUptime from './ko/monitoring-uptime'
import monitoringStatusPage from './ko/monitoring-status-page'
import shared from './ko/shared'
import errors from './ko/errors'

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
