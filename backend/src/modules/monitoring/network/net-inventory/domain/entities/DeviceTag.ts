import { v4 as uuidv4 } from 'uuid';

export interface DeviceTagProps {
  id: string;
  deviceId: string;
  key: string;
  value: string;
}

export class DeviceTag {
  readonly id: string;
  readonly deviceId: string;
  readonly key: string;
  readonly value: string;

  private constructor(props: DeviceTagProps) {
    this.id = props.id;
    this.deviceId = props.deviceId;
    this.key = props.key;
    this.value = props.value;
  }

  static create(props: DeviceTagProps): DeviceTag {
    return new DeviceTag(props);
  }

  static new(deviceId: string, key: string, value: string): DeviceTag {
    return new DeviceTag({ id: uuidv4(), deviceId, key, value });
  }
}
