// Shared OT / Industrial Monitoring (OTM) formatting helpers — badge variant
// mapping + Purdue-level metadata used across the overview, devices, assets,
// tags, alarms, and Purdue map surfaces.
import type {
  OtmDeviceStatus,
  OtmSeverity,
  OtmQuality,
  OtmAlarmState,
} from '@/api/ot-monitoring';

export type BadgeVariant = 'default' | 'success' | 'warning' | 'error' | 'info' | 'new';

export const STATUS_VARIANT: Record<OtmDeviceStatus, BadgeVariant> = {
  up: 'success',
  degraded: 'warning',
  down: 'error',
  unknown: 'default',
};

export const SEVERITY_VARIANT: Record<OtmSeverity, BadgeVariant> = {
  critical: 'error',
  major: 'warning',
  minor: 'info',
  warning: 'default',
  info: 'default',
};

export const SEVERITY_COLOR: Record<OtmSeverity, string> = {
  critical: '#ef4444',
  major: '#f97316',
  minor: '#f59e0b',
  warning: '#eab308',
  info: '#64748b',
};

export const QUALITY_VARIANT: Record<OtmQuality, BadgeVariant> = {
  good: 'success',
  uncertain: 'warning',
  bad: 'error',
};

export const ALARM_STATE_VARIANT: Record<OtmAlarmState, BadgeVariant> = {
  active: 'error',
  acknowledged: 'warning',
  cleared: 'success',
};

// Purdue level (0..5) → badge variant + accent color + icon.
export const PURDUE_META: Record<number, { color: string; icon: string; variant: BadgeVariant }> = {
  5: { color: '#6366f1', icon: 'carbon:enterprise', variant: 'info' },
  4: { color: '#3b82f6', icon: 'carbon:chart-line', variant: 'info' },
  3: { color: '#10b981', icon: 'carbon:screen', variant: 'success' },
  2: { color: '#f59e0b', icon: 'carbon:group-objects', variant: 'warning' },
  1: { color: '#ef4444', icon: 'carbon:chip', variant: 'error' },
  0: { color: '#6b7280', icon: 'carbon:iot-connect', variant: 'default' },
};

export function purdueColor(level: number): string {
  return PURDUE_META[level]?.color ?? '#64748b';
}

export function purdueVariant(level: number): BadgeVariant {
  return PURDUE_META[level]?.variant ?? 'default';
}

export const PROTOCOL_COLOR: Record<string, string> = {
  modbus: '#10b981',
  'opc-ua': '#3b82f6',
  profinet: '#f59e0b',
  bacnet: '#8b5cf6',
  dnp3: '#ec4899',
  iec104: '#f97316',
  sparkplug: '#06b6d4',
  'ethernet-ip': '#ef4444',
};
