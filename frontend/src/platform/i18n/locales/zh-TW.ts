// =============================================================================
// i18n Locale — Traditional Chinese (ZH-TW)
// Thin aggregator: composes per-module locale files.
// All page headers, subtitles, nav labels, and UI strings.
// =============================================================================

import topbar from './zh-TW/topbar'
import time from './zh-TW/time'
import auth from './zh-TW/auth'
import user from './zh-TW/user'
import page from './zh-TW/page'
import nav from './zh-TW/nav'
import common from './zh-TW/common'
import iam from './zh-TW/iam'
import tenancy from './zh-TW/tenancy'
import alerts from './zh-TW/alerts'
import account from './zh-TW/account'
import audit from './zh-TW/audit'
import ai from './zh-TW/ai'
import settings from './zh-TW/settings'
import monitoringUptime from './zh-TW/monitoring-uptime'
import monitoringStatusPage from './zh-TW/monitoring-status-page'
import shared from './zh-TW/shared'
import errors from './zh-TW/errors'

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
