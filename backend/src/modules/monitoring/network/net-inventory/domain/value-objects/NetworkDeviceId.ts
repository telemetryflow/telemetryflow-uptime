import { v4 as uuidv4 } from 'uuid';

export class NetworkDeviceId {
  private constructor(private readonly _value: string) {}

  get value(): string {
    return this._value;
  }

  static generate(): NetworkDeviceId {
    return new NetworkDeviceId(uuidv4());
  }

  static from(value: string): NetworkDeviceId {
    return new NetworkDeviceId(value);
  }

  equals(other: NetworkDeviceId): boolean {
    return this._value === other._value;
  }

  toString(): string {
    return this._value;
  }
}
