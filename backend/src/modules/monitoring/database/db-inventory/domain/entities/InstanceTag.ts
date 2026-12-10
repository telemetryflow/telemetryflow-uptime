export interface InstanceTagProps {
  id: string;
  instanceId: string;
  key: string;
  value: string;
}

export class InstanceTag {
  constructor(private props: InstanceTagProps) {}

  get id() {
    return this.props.id;
  }

  get instanceId() {
    return this.props.instanceId;
  }

  get key() {
    return this.props.key;
  }

  get value() {
    return this.props.value;
  }

  static create(props: InstanceTagProps): InstanceTag {
    return new InstanceTag(props);
  }
}
