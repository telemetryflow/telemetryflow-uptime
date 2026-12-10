export class DatabaseInstanceId {
  constructor(private readonly _value: string) {}

  get value(): string {
    return this._value;
  }

  static create(value: string): DatabaseInstanceId {
    return new DatabaseInstanceId(value);
  }

  equals(other: DatabaseInstanceId): boolean {
    return this._value === other._value;
  }

  toString(): string {
    return this._value;
  }
}
