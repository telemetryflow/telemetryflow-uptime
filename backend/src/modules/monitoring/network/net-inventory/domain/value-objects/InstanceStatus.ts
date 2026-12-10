export type InstanceStatus = 'online' | 'offline' | 'degraded' | 'maintenance' | 'unknown';

export const InstanceStatusEnum = {
  ONLINE: 'online' as InstanceStatus,
  OFFLINE: 'offline' as InstanceStatus,
  DEGRADED: 'degraded' as InstanceStatus,
  MAINTENANCE: 'maintenance' as InstanceStatus,
  UNKNOWN: 'unknown' as InstanceStatus,
};
