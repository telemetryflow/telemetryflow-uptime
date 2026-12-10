// =============================================================================
// i18n Locale — Simplified Chinese (ZH)
// Thin aggregator: composes per-module locale files.
// All page headers, subtitles, nav labels, and UI strings.
// =============================================================================

import topbar from './zh/topbar'
import time from './zh/time'
import auth from './zh/auth'
import user from './zh/user'
import page from './zh/page'
import nav from './zh/nav'
import common from './zh/common'
import iam from './zh/iam'
import tenancy from './zh/tenancy'
import alerts from './zh/alerts'
import account from './zh/account'
import audit from './zh/audit'
import ai from './zh/ai'
import settings from './zh/settings'
import monitoringUptime from './zh/monitoring-uptime'
import monitoringStatusPage from './zh/monitoring-status-page'
import shared from './zh/shared'
import errors from './zh/errors'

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
