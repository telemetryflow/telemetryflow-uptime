import { VirtualMachine } from '../domain/aggregates/VirtualMachine';
import { VMId, VMProviderEnum, VMStatusEnum, OSTypeEnum } from '../domain/value-objects';

describe('VirtualMachine', () => {
  const mockOrganizationId = '123e4567-e89b-12d3-a456-426614174000';
  const mockWorkspaceId = '123e4567-e89b-12d3-a456-426614174001';

  describe('create', () => {
    it('should create a new VirtualMachine', () => {
      const vm = VirtualMachine.create({
        name: 'test-vm-001',
        displayName: 'Test VM 001',
        hostname: 'test-vm-001.local',
        ipAddresses: ['192.168.1.100'],
        provider: VMProviderEnum.AWS,
        instanceType: 't3.medium',
        region: 'us-east-1',
        zone: 'us-east-1a',
        osType: OSTypeEnum.LINUX,
        osName: 'Ubuntu',
        osVersion: '22.04',
        cpuCores: 2,
        memoryGb: 4,
        diskGb: 100,
        agentId: undefined,
        labels: {},
        tags: {},
        organizationId: mockOrganizationId,
        workspaceId: mockWorkspaceId,
        tenantId: undefined,
      });

      expect(vm).toBeDefined();
      expect(vm.getName()).toBe('test-vm-001');
      expect(vm.getDisplayName()).toBe('Test VM 001');
      expect(vm.getHostname()).toBe('test-vm-001.local');
      expect(vm.getProvider()).toBe(VMProviderEnum.AWS);
      expect(vm.getStatus()).toBe(VMStatusEnum.UNKNOWN);
      expect(vm.getOrganizationId()).toBe(mockOrganizationId);
      expect(vm.getWorkspaceId()).toBe(mockWorkspaceId);
    });

    it('should generate a valid VMId', () => {
      const vm = VirtualMachine.create({
        name: 'test-vm-002',
        displayName: 'Test VM 002',
        hostname: 'test-vm-002.local',
        ipAddresses: ['192.168.1.101'],
        provider: VMProviderEnum.GCP,
        instanceType: 'n1-standard-2',
        region: 'us-central1',
        zone: 'us-central1-a',
        osType: OSTypeEnum.LINUX,
        osName: 'Debian',
        osVersion: '11',
        cpuCores: 2,
        memoryGb: 8,
        diskGb: 200,
        agentId: undefined,
        labels: {},
        tags: {},
        organizationId: mockOrganizationId,
        workspaceId: mockWorkspaceId,
        tenantId: undefined,
      });

      expect(vm.getId()).toBeDefined();
      expect(vm.getId().getValue()).toBeTruthy();
      expect(typeof vm.getId().getValue()).toBe('string');
    });

    it('should have domainEvents array on creation', () => {
      const vm = VirtualMachine.create({
        name: 'test-vm-003',
        displayName: 'Test VM 003',
        hostname: 'test-vm-003.local',
        ipAddresses: ['192.168.1.102'],
        provider: VMProviderEnum.AZURE,
        instanceType: 'Standard_D2s_v3',
        region: 'eastus',
        zone: 'eastus-1',
        osType: OSTypeEnum.WINDOWS,
        osName: 'Windows Server',
        osVersion: '2022',
        cpuCores: 2,
        memoryGb: 8,
        diskGb: 128,
        agentId: undefined,
        labels: {},
        tags: {},
        organizationId: mockOrganizationId,
        workspaceId: mockWorkspaceId,
        tenantId: undefined,
      });

      expect(vm.domainEvents).toBeDefined();
      expect(vm.domainEvents.length).toBe(0);
    });
  });

  describe('update', () => {
    it('should update VM properties', () => {
      const vm = VirtualMachine.create({
        name: 'test-vm',
        displayName: 'Test VM',
        hostname: 'test-vm.local',
        ipAddresses: ['192.168.1.100'],
        provider: VMProviderEnum.AWS,
        instanceType: 't3.medium',
        region: 'us-east-1',
        zone: 'us-east-1a',
        osType: OSTypeEnum.LINUX,
        osName: 'Ubuntu',
        osVersion: '22.04',
        cpuCores: 2,
        memoryGb: 4,
        diskGb: 100,
        agentId: undefined,
        labels: {},
        tags: {},
        organizationId: mockOrganizationId,
        workspaceId: mockWorkspaceId,
        tenantId: undefined,
      });

      vm.update({
        displayName: 'Updated VM Name',
        status: VMStatusEnum.RUNNING,
        cpuCores: 4,
        memoryGb: 8,
      });

      expect(vm.getDisplayName()).toBe('Updated VM Name');
      expect(vm.getStatus()).toBe(VMStatusEnum.RUNNING);
      expect(vm.getCpuCores()).toBe(4);
      expect(vm.getMemoryGb()).toBe(8);
    });
  });

  describe('recordHeartbeat', () => {
    it('should update lastSeen timestamp', () => {
      const vm = VirtualMachine.create({
        name: 'test-vm',
        displayName: 'Test VM',
        hostname: 'test-vm.local',
        ipAddresses: ['192.168.1.100'],
        provider: VMProviderEnum.AWS,
        instanceType: 't3.medium',
        region: 'us-east-1',
        zone: 'us-east-1a',
        osType: OSTypeEnum.LINUX,
        osName: 'Ubuntu',
        osVersion: '22.04',
        cpuCores: 2,
        memoryGb: 4,
        diskGb: 100,
        agentId: undefined,
        labels: {},
        tags: {},
        organizationId: mockOrganizationId,
        workspaceId: mockWorkspaceId,
        tenantId: undefined,
      });

      const beforeHeartbeat = vm.getLastSeen();

      vm.recordHeartbeat();

      const afterHeartbeat = vm.getLastSeen();

      expect(afterHeartbeat).toBeDefined();
      expect(afterHeartbeat!.getTime()).toBeGreaterThanOrEqual(
        beforeHeartbeat ? beforeHeartbeat.getTime() : 0,
      );
    });

    it('should update status to running on heartbeat', () => {
      const vm = VirtualMachine.create({
        name: 'test-vm',
        displayName: 'Test VM',
        hostname: 'test-vm.local',
        ipAddresses: ['192.168.1.100'],
        provider: VMProviderEnum.AWS,
        instanceType: 't3.medium',
        region: 'us-east-1',
        zone: 'us-east-1a',
        osType: OSTypeEnum.LINUX,
        osName: 'Ubuntu',
        osVersion: '22.04',
        cpuCores: 2,
        memoryGb: 4,
        diskGb: 100,
        agentId: undefined,
        labels: {},
        tags: {},
        organizationId: mockOrganizationId,
        workspaceId: mockWorkspaceId,
        tenantId: undefined,
      });

      vm.recordHeartbeat();

      expect(vm.getStatus()).toBe(VMStatusEnum.RUNNING);
    });
  });

  describe('delete', () => {
    it('should set deletedAt timestamp', () => {
      const vm = VirtualMachine.create({
        name: 'test-vm',
        displayName: 'Test VM',
        hostname: 'test-vm.local',
        ipAddresses: ['192.168.1.100'],
        provider: VMProviderEnum.AWS,
        instanceType: 't3.medium',
        region: 'us-east-1',
        zone: 'us-east-1a',
        osType: OSTypeEnum.LINUX,
        osName: 'Ubuntu',
        osVersion: '22.04',
        cpuCores: 2,
        memoryGb: 4,
        diskGb: 100,
        agentId: undefined,
        labels: {},
        tags: {},
        organizationId: mockOrganizationId,
        workspaceId: mockWorkspaceId,
        tenantId: undefined,
      });

      vm.delete();

      expect(vm.getDeletedAt()).toBeDefined();
    });

    it('should not emit domain events on delete', () => {
      const vm = VirtualMachine.create({
        name: 'test-vm',
        displayName: 'Test VM',
        hostname: 'test-vm.local',
        ipAddresses: ['192.168.1.100'],
        provider: VMProviderEnum.AWS,
        instanceType: 't3.medium',
        region: 'us-east-1',
        zone: 'us-east-1a',
        osType: OSTypeEnum.LINUX,
        osName: 'Ubuntu',
        osVersion: '22.04',
        cpuCores: 2,
        memoryGb: 4,
        diskGb: 100,
        agentId: undefined,
        labels: {},
        tags: {},
        organizationId: mockOrganizationId,
        workspaceId: mockWorkspaceId,
        tenantId: undefined,
      });

      vm.clearEvents();
      vm.delete();

      expect(vm.domainEvents.length).toBe(0);
      expect(vm.getDeletedAt()).toBeDefined();
    });
  });
});
