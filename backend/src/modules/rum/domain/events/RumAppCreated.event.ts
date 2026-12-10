import { DomainEvent } from '@/shared/domain/DomainEvent';

export interface RumAppCreatedEventProps {
  rumAppId: string;
  name: string;
  publicKey: string;
  organizationId: string;
  createdBy?: string;
}

export class RumAppCreatedEvent extends DomainEvent {
  readonly rumAppId: string;
  readonly name: string;
  readonly publicKey: string;
  readonly organizationId: string;
  readonly createdBy?: string;

  constructor(props: RumAppCreatedEventProps) {
    super();
    this.rumAppId = props.rumAppId;
    this.name = props.name;
    this.publicKey = props.publicKey;
    this.organizationId = props.organizationId;
    this.createdBy = props.createdBy;
  }
}
