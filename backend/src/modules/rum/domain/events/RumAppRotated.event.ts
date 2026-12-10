import { DomainEvent } from '@/shared/domain/DomainEvent';

export interface RumAppRotatedEventProps {
  rumAppId: string;
  organizationId: string;
  previousPublicKey: string;
  newPublicKey: string;
  rotatedBy?: string;
}

export class RumAppRotatedEvent extends DomainEvent {
  readonly rumAppId: string;
  readonly organizationId: string;
  readonly previousPublicKey: string;
  readonly newPublicKey: string;
  readonly rotatedBy?: string;

  constructor(props: RumAppRotatedEventProps) {
    super();
    this.rumAppId = props.rumAppId;
    this.organizationId = props.organizationId;
    this.previousPublicKey = props.previousPublicKey;
    this.newPublicKey = props.newPublicKey;
    this.rotatedBy = props.rotatedBy;
  }
}
