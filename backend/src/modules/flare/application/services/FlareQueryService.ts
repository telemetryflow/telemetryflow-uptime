import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import {
  FLARE_REPOSITORY,
  FlareArchive,
  FlareMetadata,
  IFlareRepository,
} from "../../domain/repositories/IFlareRepository";

export interface ListFlaresParams {
  page?: number;
  pageSize?: number;
  incidentRef?: string;
}

export interface ListFlaresResult {
  items: FlareMetadata[];
  total: number;
  page: number;
  pageSize: number;
}

/**
 * FlareQueryService — the JWT read path for flares. Every method is
 * organization-scoped; a flare belonging to another org is treated as not found
 * (no cross-tenant read, no existence oracle).
 */
@Injectable()
export class FlareQueryService {
  constructor(
    @Inject(FLARE_REPOSITORY)
    private readonly repo: IFlareRepository,
  ) {}

  async list(
    organizationId: string,
    params: ListFlaresParams = {},
  ): Promise<ListFlaresResult> {
    const page = params.page && params.page > 0 ? params.page : 1;
    const pageSize =
      params.pageSize && params.pageSize > 0 ? params.pageSize : 50;
    const { items, total } = await this.repo.findByOrganization(organizationId, {
      page,
      pageSize,
      incidentRef: params.incidentRef,
    });
    return { items, total, page, pageSize };
  }

  async getById(organizationId: string, id: string): Promise<FlareMetadata> {
    const meta = await this.repo.findById(organizationId, id);
    if (!meta) {
      throw new NotFoundException("Flare not found");
    }
    return meta;
  }

  async getArchive(organizationId: string, id: string): Promise<FlareArchive> {
    const archive = await this.repo.findArchive(organizationId, id);
    if (!archive) {
      throw new NotFoundException("Flare not found");
    }
    return archive;
  }
}
