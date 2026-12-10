import { DeviceTag } from '../entities/DeviceTag';

export interface IDeviceTagRepository {
  findByDeviceId(deviceId: string): Promise<DeviceTag[]>;
  save(tag: DeviceTag): Promise<void>;
  deleteByDeviceId(deviceId: string): Promise<void>;
}

export const DEVICE_TAG_REPOSITORY = 'IDeviceTagRepository';
