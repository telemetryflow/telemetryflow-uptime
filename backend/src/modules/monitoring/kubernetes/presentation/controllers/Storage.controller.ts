import {
  Controller,
  Get,
  Param,
  Query,
  UseGuards,
  ParseUUIDPipe,
  Request,
  BadRequestException,
  Inject,
} from "@nestjs/common";
import { SafePathPipe } from "@/shared/pipes/SafePathPipe";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
} from "@nestjs/swagger";
import { QueryBus } from "@nestjs/cqrs";
import { JwtAuthGuard } from "@/modules/auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "@/modules/auth/guards/permissions.guard";
import { RequirePermissions } from "@/modules/auth/decorators/permissions.decorator";
import { AuthenticatedUser } from "@/modules/auth/interfaces/jwt-payload.interface";
import {
  IPersistentVolumeRepository,
  PV_REPOSITORY,
  IPersistentVolumeClaimRepository,
  PVC_REPOSITORY,
} from "../../domain/repositories";
import { GetPVMetricsQuery } from "../../application/queries";
import type { PVMetricsResponse } from "../../application/handlers/GetPVMetrics.handler";

@ApiTags("monitoring-kubernetes")
@ApiBearerAuth()
@Controller("monitoring/kubernetes")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class StorageController {
  constructor(
    @Inject(PV_REPOSITORY)
    private readonly pvRepository: IPersistentVolumeRepository,
    @Inject(PVC_REPOSITORY)
    private readonly pvcRepository: IPersistentVolumeClaimRepository,
    private readonly queryBus: QueryBus,
  ) {}

  // ==========================================================================
  // PersistentVolume Endpoints
  // ==========================================================================

  @Get("clusters/:clusterId/persistent-volumes")
  @RequirePermissions("monitoring:kubernetes:read")
  @ApiOperation({ summary: "List Persistent Volumes in Cluster" })
  @ApiParam({ name: "clusterId", description: "Cluster ID" })
  @ApiQuery({ name: "page", required: false, type: Number })
  @ApiQuery({ name: "limit", required: false, type: Number })
  @ApiQuery({ name: "storageClassName", required: false, type: String })
  @ApiQuery({
    name: "phase",
    required: false,
    enum: ["Available", "Bound", "Released", "Failed", "Pending"],
  })
  @ApiQuery({ name: "name", required: false, type: String })
  @ApiResponse({ status: 200, description: "List of persistent volumes" })
  async listPersistentVolumes(
    @Request() req: { user: AuthenticatedUser },
    @Param("clusterId", ParseUUIDPipe) clusterId: string,
    @Query("page") page: number = 1,
    @Query("limit") limit: number = 50,
    @Query("storageClassName") storageClassName?: string,
    @Query("phase") phase?: string,
    @Query("name") name?: string,
  ) {
    if (!req.user.organizationId) {
      throw new BadRequestException("User must belong to an organization");
    }

    const result = await this.pvRepository.findAll(
      {
        clusterId,
        organizationId: req.user.organizationId,
        storageClassName,
        phase: phase as any,
        name,
      },
      { page, limit },
    );

    return {
      persistentVolumes: result.pvs.map((pv) => ({
        id: pv.getId(),
        clusterId: pv.getClusterId(),
        name: pv.getName(),
        uid: pv.getUid(),
        capacity: pv.getCapacity(),
        accessModes: pv.getAccessModes(),
        reclaimPolicy: pv.getReclaimPolicy(),
        storageClassName: pv.getStorageClassName(),
        volumeMode: pv.getVolumeMode(),
        phase: pv.getPhase(),
        claimRef: pv.getClaimRef(),
        labels: pv.getLabels(),
        healthStatus: pv.getHealthStatus(),
        capacityBytes: pv.getCapacityBytes(),
        createdAt: pv.getCreatedAt(),
        updatedAt: pv.getUpdatedAt(),
      })),
      total: result.total,
      page: result.page,
      limit: result.limit,
      totalPages: result.totalPages,
    };
  }

  @Get("persistent-volumes/:id")
  @RequirePermissions("monitoring:kubernetes:read")
  @ApiOperation({ summary: "Get Persistent Volume by ID" })
  @ApiParam({ name: "id", description: "PersistentVolume ID" })
  @ApiResponse({ status: 200, description: "PersistentVolume details" })
  @ApiResponse({ status: 404, description: "PersistentVolume not found" })
  async getPersistentVolume(
    @Request() req: { user: AuthenticatedUser },
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    if (!req.user.organizationId) {
      throw new BadRequestException("User must belong to an organization");
    }

    const pv = await this.pvRepository.findById(id);
    if (!pv || pv.getOrganizationId() !== req.user.organizationId) {
      throw new BadRequestException("PersistentVolume not found");
    }

    return {
      id: pv.getId(),
      clusterId: pv.getClusterId(),
      name: pv.getName(),
      uid: pv.getUid(),
      capacity: pv.getCapacity(),
      accessModes: pv.getAccessModes(),
      reclaimPolicy: pv.getReclaimPolicy(),
      storageClassName: pv.getStorageClassName(),
      volumeMode: pv.getVolumeMode(),
      phase: pv.getPhase(),
      claimRef: pv.getClaimRef(),
      labels: pv.getLabels(),
      annotations: pv.getAnnotations(),
      persistentVolumeSource: pv.getPersistentVolumeSource(),
      mountOptions: pv.getMountOptions(),
      nodeAffinity: pv.getNodeAffinity(),
      healthStatus: pv.getHealthStatus(),
      capacityBytes: pv.getCapacityBytes(),
      createdAt: pv.getCreatedAt(),
      updatedAt: pv.getUpdatedAt(),
    };
  }

  @Get("clusters/:clusterId/persistent-volumes/:pvName/metrics")
  @RequirePermissions("monitoring:kubernetes:read")
  @ApiOperation({ summary: "Get PV I/O Metrics from ClickHouse" })
  @ApiParam({ name: "clusterId", description: "Cluster ID" })
  @ApiParam({ name: "pvName", description: "PersistentVolume name" })
  @ApiQuery({
    name: "interval",
    required: false,
    enum: ["5m", "15m", "30m", "3h", "6h", "12h", "24h", "7d", "30d"],
  })
  @ApiResponse({ status: 200, description: "PV time-series metrics" })
  async getPVMetrics(
    @Request() req: { user: AuthenticatedUser },
    @Param("clusterId", ParseUUIDPipe) clusterId: string,
    @Param("pvName", SafePathPipe) pvName: string,
    @Query("interval") interval: string = "1h",
  ): Promise<PVMetricsResponse> {
    if (!req.user.organizationId) {
      throw new BadRequestException("User must belong to an organization");
    }
    return this.queryBus.execute(
      new GetPVMetricsQuery(req.user.organizationId, clusterId, pvName, interval),
    );
  }

  // ==========================================================================
  // PersistentVolumeClaim Endpoints
  // ==========================================================================

  @Get("clusters/:clusterId/persistent-volume-claims")
  @RequirePermissions("monitoring:kubernetes:read")
  @ApiOperation({ summary: "List Persistent Volume Claims in Cluster" })
  @ApiParam({ name: "clusterId", description: "Cluster ID" })
  @ApiQuery({ name: "page", required: false, type: Number })
  @ApiQuery({ name: "limit", required: false, type: Number })
  @ApiQuery({ name: "namespaceId", required: false, type: String })
  @ApiQuery({ name: "storageClassName", required: false, type: String })
  @ApiQuery({
    name: "phase",
    required: false,
    enum: ["Pending", "Bound", "Lost"],
  })
  @ApiQuery({ name: "name", required: false, type: String })
  @ApiResponse({ status: 200, description: "List of persistent volume claims" })
  async listPersistentVolumeClaims(
    @Request() req: { user: AuthenticatedUser },
    @Param("clusterId", ParseUUIDPipe) clusterId: string,
    @Query("page") page: number = 1,
    @Query("limit") limit: number = 50,
    @Query("namespaceId") namespaceId?: string,
    @Query("storageClassName") storageClassName?: string,
    @Query("phase") phase?: string,
    @Query("name") name?: string,
  ) {
    if (!req.user.organizationId) {
      throw new BadRequestException("User must belong to an organization");
    }

    const result = await this.pvcRepository.findAll(
      {
        clusterId,
        organizationId: req.user.organizationId,
        namespaceId,
        storageClassName,
        phase: phase as any,
        name,
      },
      { page, limit },
    );

    return {
      persistentVolumeClaims: result.pvcs.map((pvc) => ({
        id: pvc.getId(),
        clusterId: pvc.getClusterId(),
        namespaceId: pvc.getNamespaceId(),
        name: pvc.getName(),
        uid: pvc.getUid(),
        accessModes: pvc.getAccessModes(),
        storageClassName: pvc.getStorageClassName(),
        volumeName: pvc.getVolumeName(),
        volumeMode: pvc.getVolumeMode(),
        phase: pvc.getPhase(),
        requestedStorage: pvc.getRequestedStorage(),
        labels: pvc.getLabels(),
        healthStatus: pvc.getHealthStatus(),
        isBound: pvc.isBound(),
        createdAt: pvc.getCreatedAt(),
        updatedAt: pvc.getUpdatedAt(),
      })),
      total: result.total,
      page: result.page,
      limit: result.limit,
      totalPages: result.totalPages,
    };
  }

  @Get("persistent-volume-claims/:id")
  @RequirePermissions("monitoring:kubernetes:read")
  @ApiOperation({ summary: "Get Persistent Volume Claim by ID" })
  @ApiParam({ name: "id", description: "PersistentVolumeClaim ID" })
  @ApiResponse({ status: 200, description: "PersistentVolumeClaim details" })
  @ApiResponse({ status: 404, description: "PersistentVolumeClaim not found" })
  async getPersistentVolumeClaim(
    @Request() req: { user: AuthenticatedUser },
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    if (!req.user.organizationId) {
      throw new BadRequestException("User must belong to an organization");
    }

    const pvc = await this.pvcRepository.findById(id);
    if (!pvc || pvc.getOrganizationId() !== req.user.organizationId) {
      throw new BadRequestException("PersistentVolumeClaim not found");
    }

    return {
      id: pvc.getId(),
      clusterId: pvc.getClusterId(),
      namespaceId: pvc.getNamespaceId(),
      name: pvc.getName(),
      uid: pvc.getUid(),
      accessModes: pvc.getAccessModes(),
      storageClassName: pvc.getStorageClassName(),
      volumeName: pvc.getVolumeName(),
      volumeMode: pvc.getVolumeMode(),
      phase: pvc.getPhase(),
      resources: pvc.getResources(),
      labels: pvc.getLabels(),
      annotations: pvc.getAnnotations(),
      selector: pvc.getSelector(),
      conditions: pvc.getConditions(),
      healthStatus: pvc.getHealthStatus(),
      requestedStorage: pvc.getRequestedStorage(),
      requestedStorageBytes: pvc.getRequestedStorageBytes(),
      isBound: pvc.isBound(),
      createdAt: pvc.getCreatedAt(),
      updatedAt: pvc.getUpdatedAt(),
    };
  }

  @Get("namespaces/:namespaceId/persistent-volume-claims")
  @RequirePermissions("monitoring:kubernetes:read")
  @ApiOperation({ summary: "List Persistent Volume Claims in Namespace" })
  @ApiParam({ name: "namespaceId", description: "Namespace ID" })
  @ApiQuery({ name: "page", required: false, type: Number })
  @ApiQuery({ name: "limit", required: false, type: Number })
  @ApiResponse({
    status: 200,
    description: "List of persistent volume claims in namespace",
  })
  async listPVCsInNamespace(
    @Request() req: { user: AuthenticatedUser },
    @Param("namespaceId", ParseUUIDPipe) namespaceId: string,
    @Query("page") page: number = 1,
    @Query("limit") limit: number = 50,
  ) {
    if (!req.user.organizationId) {
      throw new BadRequestException("User must belong to an organization");
    }

    const result = await this.pvcRepository.findByNamespaceId(
      namespaceId,
      req.user.organizationId,
      {
        page,
        limit,
      },
    );

    return {
      persistentVolumeClaims: result.pvcs.map((pvc) => ({
        id: pvc.getId(),
        clusterId: pvc.getClusterId(),
        namespaceId: pvc.getNamespaceId(),
        name: pvc.getName(),
        phase: pvc.getPhase(),
        requestedStorage: pvc.getRequestedStorage(),
        volumeName: pvc.getVolumeName(),
        healthStatus: pvc.getHealthStatus(),
        createdAt: pvc.getCreatedAt(),
      })),
      total: result.total,
      page: result.page,
      limit: result.limit,
      totalPages: result.totalPages,
    };
  }
}
