import {
  Controller,
  Post,
  Get,
  Patch,
  Delete,
  Body,
  Param,
  HttpCode,
  HttpStatus,
  UseGuards,
} from "@nestjs/common";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBody,
  ApiBearerAuth,
} from "@nestjs/swagger";
import { CommandBus, QueryBus } from "@nestjs/cqrs";
import { JwtAuthGuard } from "../../../auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "../../../auth/guards/permissions.guard";
import { RequirePermissions } from "../../../auth/decorators/permissions.decorator";
import { CreateRegionCommand } from "../../application/commands/CreateRegion.command";
import { UpdateRegionCommand } from "../../application/commands/UpdateRegion.command";
import { DeleteRegionCommand } from "../../application/commands/DeleteRegion.command";
import { GetRegionQuery } from "../../application/queries/GetRegion.query";
import { ListRegionsQuery } from "../../application/queries/ListRegions.query";
import { IamRegionResponseDto } from "../../application/dto/RegionResponse.dto";
import { IamCreateRegionDto, IamUpdateRegionDto } from "../dto/Region.dto";

@ApiTags("iam-regions")
@ApiBearerAuth('JWT')
@Controller("iam/regions")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class RegionController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  @Post()
  @RequirePermissions("region:write")
  @ApiOperation({ summary: "Create region" })
  @ApiBody({ type: IamCreateRegionDto })
  @ApiResponse({ status: 201, type: IamRegionResponseDto })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Forbidden" })
  async create(@Body() dto: IamCreateRegionDto): Promise<IamRegionResponseDto> {
    const command = new CreateRegionCommand(
      dto.name,
      dto.code,
      dto.description,
    );
    return await this.commandBus.execute(command);
  }

  @Get()
  @RequirePermissions("region:read")
  @ApiOperation({ summary: "List regions" })
  @ApiResponse({ status: 200, type: [IamRegionResponseDto] })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Forbidden" })
  async list(): Promise<IamRegionResponseDto[]> {
    const query = new ListRegionsQuery();
    return await this.queryBus.execute(query);
  }

  @Get(":id")
  @RequirePermissions("region:read")
  @ApiOperation({ summary: "Get region by ID" })
  @ApiParam({ name: "id", description: "Region UUID" })
  @ApiResponse({ status: 200, type: IamRegionResponseDto })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Forbidden" })
  @ApiResponse({ status: 404, description: "Region not found" })
  async getById(@Param("id") id: string): Promise<IamRegionResponseDto> {
    const query = new GetRegionQuery(id);
    return await this.queryBus.execute(query);
  }

  @Patch(":id")
  @RequirePermissions("region:write")
  @ApiOperation({ summary: "Update region" })
  @ApiParam({ name: "id", description: "Region UUID" })
  @ApiBody({ type: IamUpdateRegionDto })
  @ApiResponse({ status: 200, type: IamRegionResponseDto })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Forbidden" })
  @ApiResponse({ status: 404, description: "Region not found" })
  async update(
    @Param("id") id: string,
    @Body() dto: IamUpdateRegionDto,
  ): Promise<IamRegionResponseDto> {
    const command = new UpdateRegionCommand(id, dto.name, dto.description);
    return await this.commandBus.execute(command);
  }

  @Delete(":id")
  @RequirePermissions("region:delete")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Delete region" })
  @ApiParam({ name: "id", description: "Region UUID" })
  @ApiResponse({ status: 204 })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Forbidden" })
  @ApiResponse({ status: 404, description: "Region not found" })
  async delete(@Param("id") id: string): Promise<void> {
    const command = new DeleteRegionCommand(id);
    await this.commandBus.execute(command);
  }
}
