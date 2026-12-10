export enum InstanceStatusEnum {
  ONLINE = 'online',
  OFFLINE = 'offline',
  DEGRADED = 'degraded',
  UNKNOWN = 'unknown',
  MAINTENANCE = 'maintenance',
}

export type InstanceStatus = InstanceStatusEnum;
