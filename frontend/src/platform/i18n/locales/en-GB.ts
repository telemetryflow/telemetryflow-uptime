// =============================================================================
// i18n Locale — English (UK) (EN-GB)
// Thin aggregator: composes per-module locale files.
// All page headers, subtitles, nav labels, and UI strings.
// =============================================================================

import topbar from './en-GB/topbar'
import time from './en-GB/time'
import auth from './en-GB/auth'
import user from './en-GB/user'
import page from './en-GB/page'
import nav from './en-GB/nav'
import common from './en-GB/common'
import iam from './en-GB/iam'
import tenancy from './en-GB/tenancy'
import alerts from './en-GB/alerts'
import account from './en-GB/account'
import audit from './en-GB/audit'
import ai from './en-GB/ai'
import settings from './en-GB/settings'
import monitoringUptime from './en-GB/monitoring-uptime'
import monitoringStatusPage from './en-GB/monitoring-status-page'
import shared from './en-GB/shared'
import errors from './en-GB/errors'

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
