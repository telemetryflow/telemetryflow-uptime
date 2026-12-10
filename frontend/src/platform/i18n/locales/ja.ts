// =============================================================================
// i18n Locale — Japanese (JA)
// Thin aggregator: composes per-module locale files.
// All page headers, subtitles, nav labels, and UI strings.
// =============================================================================

import topbar from './ja/topbar'
import time from './ja/time'
import auth from './ja/auth'
import user from './ja/user'
import page from './ja/page'
import nav from './ja/nav'
import common from './ja/common'
import iam from './ja/iam'
import tenancy from './ja/tenancy'
import alerts from './ja/alerts'
import account from './ja/account'
import audit from './ja/audit'
import ai from './ja/ai'
import settings from './ja/settings'
import monitoringUptime from './ja/monitoring-uptime'
import monitoringStatusPage from './ja/monitoring-status-page'
import shared from './ja/shared'
import errors from './ja/errors'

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
