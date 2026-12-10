import 'reflect-metadata';
import { ACUCapacityDto, AuroraScalingEventDto, AuroraServerlessResponseDto } from '../db-aws-rds-aurora/application/dto/aurora-serverless-response.dto';
import { AuroraTopologyEndpointDto, AuroraTopologyInstanceDto, AuroraTopologyResponseDto } from '../db-aws-rds-aurora/application/dto/aurora-topology-response.dto';

describe('Aurora DTOs', () => {
  describe('ACUCapacityDto', () => {
    it('should set and get all properties', () => {
      const dto = new ACUCapacityDto();
      dto.instanceIdentifier = 'aurora-1';
      dto.currentAcu = 4;
      dto.minAcu = 0.5;
      dto.maxAcu = 16;
      dto.utilizationPct = 25.0;

      expect(dto.instanceIdentifier).toBe('aurora-1');
      expect(dto.currentAcu).toBe(4);
      expect(dto.minAcu).toBe(0.5);
      expect(dto.maxAcu).toBe(16);
      expect(dto.utilizationPct).toBe(25.0);
    });
  });

  describe('AuroraScalingEventDto', () => {
    it('should set and get all properties', () => {
      const dto = new AuroraScalingEventDto();
      dto.timestamp = '2024-01-01T00:00:00Z';
      dto.instanceIdentifier = 'aurora-1';
      dto.previousAcu = 2;
      dto.newAcu = 4;
      dto.direction = 'up';

      expect(dto.timestamp).toBe('2024-01-01T00:00:00Z');
      expect(dto.instanceIdentifier).toBe('aurora-1');
      expect(dto.previousAcu).toBe(2);
      expect(dto.newAcu).toBe(4);
      expect(dto.direction).toBe('up');
    });
  });

  describe('AuroraServerlessResponseDto', () => {
    it('should set and get all properties', () => {
      const acu = new ACUCapacityDto();
      acu.instanceIdentifier = 'aurora-1';
      acu.currentAcu = 4;

      const event = new AuroraScalingEventDto();
      event.timestamp = '2024-01-01T00:00:00Z';
      event.instanceIdentifier = 'aurora-1';
      event.previousAcu = 2;
      event.newAcu = 4;
      event.direction = 'up';

      const dto = new AuroraServerlessResponseDto();
      dto.instances = [acu];
      dto.scalingEvents = [event];
      dto.estimatedAcuHours = 96;

      expect(dto.instances).toHaveLength(1);
      expect(dto.instances[0].currentAcu).toBe(4);
      expect(dto.scalingEvents).toHaveLength(1);
      expect(dto.scalingEvents[0].direction).toBe('up');
      expect(dto.estimatedAcuHours).toBe(96);
    });
  });

  describe('AuroraTopologyEndpointDto', () => {
    it('should set and get all properties', () => {
      const dto = new AuroraTopologyEndpointDto();
      dto.endpoint = 'cluster-endpoint.cluster-xxx.us-east-1.rds.amazonaws.com';
      dto.type = 'WRITE';
      dto.targetInstances = ['aurora-1'];

      expect(dto.endpoint).toBe('cluster-endpoint.cluster-xxx.us-east-1.rds.amazonaws.com');
      expect(dto.type).toBe('WRITE');
      expect(dto.targetInstances).toEqual(['aurora-1']);
    });

    it('should allow optional targetInstances to be undefined', () => {
      const dto = new AuroraTopologyEndpointDto();
      dto.endpoint = 'reader.cluster-xxx.us-east-1.rds.amazonaws.com';
      dto.type = 'READ';
      expect(dto.targetInstances).toBeUndefined();
    });
  });

  describe('AuroraTopologyInstanceDto', () => {
    it('should set and get all properties', () => {
      const dto = new AuroraTopologyInstanceDto();
      dto.id = 'inst-001';
      dto.instanceIdentifier = 'aurora-1';
      dto.role = 'writer';
      dto.instanceClass = 'db.serverless';
      dto.availabilityZone = 'us-east-1a';
      dto.status = 'available';
      dto.isServerlessV2 = true;
      dto.currentAcu = 4;

      expect(dto.id).toBe('inst-001');
      expect(dto.instanceIdentifier).toBe('aurora-1');
      expect(dto.role).toBe('writer');
      expect(dto.instanceClass).toBe('db.serverless');
      expect(dto.availabilityZone).toBe('us-east-1a');
      expect(dto.status).toBe('available');
      expect(dto.isServerlessV2).toBe(true);
      expect(dto.currentAcu).toBe(4);
    });

    it('should allow optional properties to be undefined', () => {
      const dto = new AuroraTopologyInstanceDto();
      dto.id = 'inst-002';
      dto.instanceIdentifier = 'aurora-2';
      dto.role = 'reader';
      dto.status = 'available';
      dto.isServerlessV2 = false;

      expect(dto.instanceClass).toBeUndefined();
      expect(dto.availabilityZone).toBeUndefined();
      expect(dto.currentAcu).toBeUndefined();
    });
  });

  describe('AuroraTopologyResponseDto', () => {
    it('should set and get all properties', () => {
      const writer = new AuroraTopologyInstanceDto();
      writer.id = 'inst-001';
      writer.instanceIdentifier = 'aurora-1';
      writer.role = 'writer';
      writer.status = 'available';
      writer.isServerlessV2 = true;

      const reader = new AuroraTopologyInstanceDto();
      reader.id = 'inst-002';
      reader.instanceIdentifier = 'aurora-2';
      reader.role = 'reader';
      reader.status = 'available';
      reader.isServerlessV2 = false;

      const endpoint = new AuroraTopologyEndpointDto();
      endpoint.endpoint = 'cluster-endpoint.cluster-xxx.us-east-1.rds.amazonaws.com';
      endpoint.type = 'WRITE';

      const dto = new AuroraTopologyResponseDto();
      dto.clusterIdentifier = 'aurora-cluster-1';
      dto.engineType = 'aurora-postgresql';
      dto.clusterStatus = 'available';
      dto.writer = writer;
      dto.readers = [reader];
      dto.endpoints = [endpoint];
      dto.availabilityZones = ['us-east-1a', 'us-east-1b'];
      dto.lastTopologySyncAt = new Date();

      expect(dto.clusterIdentifier).toBe('aurora-cluster-1');
      expect(dto.engineType).toBe('aurora-postgresql');
      expect(dto.clusterStatus).toBe('available');
      expect(dto.writer.role).toBe('writer');
      expect(dto.readers).toHaveLength(1);
      expect(dto.readers[0].role).toBe('reader');
      expect(dto.endpoints).toHaveLength(1);
      expect(dto.availabilityZones).toHaveLength(2);
      expect(dto.lastTopologySyncAt).toBeInstanceOf(Date);
    });

    it('should allow optional properties to be undefined', () => {
      const dto = new AuroraTopologyResponseDto();
      dto.clusterIdentifier = 'cluster-2';
      dto.engineType = 'aurora-mysql';
      dto.writer = new AuroraTopologyInstanceDto();
      dto.readers = [];
      dto.endpoints = [];
      dto.availabilityZones = [];

      expect(dto.clusterStatus).toBeUndefined();
      expect(dto.lastTopologySyncAt).toBeUndefined();
    });
  });
});
