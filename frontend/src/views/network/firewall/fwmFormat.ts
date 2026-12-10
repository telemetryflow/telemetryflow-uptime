// Shared Firewall Monitoring (FWM) formatting helpers — severity/action badge
// variant mapping used across the ops overview, threat feed, and rule analytics.
import type { FwmSeverity, FwmAction, FwmRuleAction } from '@/api/firewall-monitoring';

export type BadgeVariant = 'default' | 'success' | 'warning' | 'error' | 'info' | 'new';

export const SEVERITY_VARIANT: Record<FwmSeverity, BadgeVariant> = {
  critical: 'error',
  high: 'warning',
  medium: 'info',
  low: 'default',
  info: 'default',
};

export const SEVERITY_COLOR: Record<FwmSeverity, string> = {
  critical: '#ef4444',
  high: '#f59e0b',
  medium: '#3b82f6',
  low: '#94a3b8',
  info: '#94a3b8',
};

export const SEVERITY_ORDER: FwmSeverity[] = ['critical', 'high', 'medium', 'low', 'info'];

export function actionVariant(action: FwmAction | FwmRuleAction): BadgeVariant {
  switch (action) {
    case 'allow':
      return 'success';
    case 'deny':
    case 'drop':
    case 'block':
    case 'reject':
    case 'reset':
      return 'error';
    default:
      return 'default';
  }
}
