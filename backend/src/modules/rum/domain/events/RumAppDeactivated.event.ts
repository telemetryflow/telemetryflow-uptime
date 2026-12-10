import { DomainEvent } from '@/shared/domain/DomainEvent';

export interface RumAppDeactivatedEventProps {
  rumAppId: string;
  organizationId: string;
  deactivatedBy?: string;
}

export class RumAppDeactivatedEvent extends DomainEvent {
  readonly rumAppId: string;
  readonly organizationId: string;
  readonly deactivatedBy?: string;

  constructor(props: RumAppDeactivatedEventProps) {
    super();
    this.rumAppId = props.rumAppId;
    this.organizationId = props.organizationId;
    this.deactivatedBy = props.deactivatedBy;
  }
}
