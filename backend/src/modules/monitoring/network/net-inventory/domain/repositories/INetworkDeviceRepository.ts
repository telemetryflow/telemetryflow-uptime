import { NetworkDevice } from '../aggregates/NetworkDevice';

export interface ListDevicesFilters {
  organizationId: string;
  type?: string;
  status?: string;
  site?: string;
  environment?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export interface INetworkDeviceRepository {
  findById(id: string, orgId: string): Promise<NetworkDevice | null>;
  findAll(filters: ListDevicesFilters): Promise<{ items: NetworkDevice[]; total: number }>;
  findByIpAddress(ip: string, orgId: string): Promise<NetworkDevice | null>;
  save(device: NetworkDevice): Promise<void>;
  delete(id: string, orgId: string): Promise<void>;
  countByStatus(orgId: string): Promise<Record<string, number>>;
  countByType(orgId: string): Promise<Record<string, number>>;
}

export const NETWORK_DEVICE_REPOSITORY = 'INetworkDeviceRepository';
