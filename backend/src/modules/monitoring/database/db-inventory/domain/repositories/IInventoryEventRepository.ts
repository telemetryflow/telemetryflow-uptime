export interface InventoryEvent {
  timestamp: Date;
  eventType: string;
  instanceId: string;
  instanceType: string;
  instanceName: string;
  actor: string;
  oldValue?: string;
  newValue?: string;
  details?: string;
  organizationId: string;
  workspaceId?: string;
}

export interface IInventoryEventRepository {
  insert(event: InventoryEvent): Promise<void>;
  queryByInstance(instanceId: string, from: Date, to: Date): Promise<InventoryEvent[]>;
}

export const INVENTORY_EVENT_REPOSITORY = 'IInventoryEventRepository';
