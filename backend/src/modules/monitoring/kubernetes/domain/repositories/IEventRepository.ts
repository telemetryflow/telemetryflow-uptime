import { KubernetesEvent } from "../entities/KubernetesEvent";

export const EVENT_REPOSITORY = "EVENT_REPOSITORY";

export interface EventFilter {
  clusterId: string;
  organizationId?: string;
  namespaceId?: string;
  type?: string;
  involvedKind?: string;
}

export interface EventPagination {
  page: number;
  limit: number;
}

export interface EventListResult {
  events: KubernetesEvent[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface IEventRepository {
  findById(id: string): Promise<KubernetesEvent | null>;
  findByClusterId(clusterId: string): Promise<KubernetesEvent[]>;
  findAll(
    filter: EventFilter,
    pagination: EventPagination,
  ): Promise<EventListResult>;
  save(event: KubernetesEvent): Promise<void>;
  saveMany(events: KubernetesEvent[]): Promise<void>;
  delete(id: string): Promise<void>;
  deleteMany(ids: string[]): Promise<void>;
  deleteByClusterId(clusterId: string): Promise<void>;
  countByClusterId(clusterId: string): Promise<number>;
}
