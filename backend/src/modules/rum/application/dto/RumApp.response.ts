import { RumApp } from '../../domain';

/**
 * Response DTO for a RUM app. The public key is safe to expose (it is not secret —
 * it ships in browser bundles by design). No secret material exists on this aggregate.
 */
export class RumAppResponseDto {
  id!: string;
  organizationId!: string;
  name!: string;
  publicKey!: string;
  originAllowlist!: string[];
  samplingHeadRate!: number;
  isActive!: boolean;
  createdBy?: string;
  createdAt!: string;
  updatedAt!: string;

  static fromDomain(app: RumApp): RumAppResponseDto {
    const dto = new RumAppResponseDto();
    dto.id = app.getId().getValue();
    dto.organizationId = app.getOrganizationId();
    dto.name = app.getName();
    dto.publicKey = app.getPublicKey().getValue();
    dto.originAllowlist = app.getOriginAllowlist().toArray();
    dto.samplingHeadRate = app.getSamplingHeadRate();
    dto.isActive = app.getIsActive();
    dto.createdBy = app.getCreatedBy();
    dto.createdAt = app.getCreatedAt().toISOString();
    dto.updatedAt = app.getUpdatedAt().toISOString();
    return dto;
  }
}

export interface PaginatedRumAppsResponse {
  items: RumAppResponseDto[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}
