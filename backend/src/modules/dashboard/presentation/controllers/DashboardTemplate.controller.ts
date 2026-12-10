import {
  Controller,
  Get,
  Param,
  Query,
  NotFoundException,
  UseGuards,
} from "@nestjs/common";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiQuery,
  ApiBearerAuth,
} from "@nestjs/swagger";
import { JwtAuthGuard } from "../../../auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "../../../auth/guards/permissions.guard";
import { RequirePermissions } from "../../../auth/decorators/permissions.decorator";
import {
  DashboardTemplateService,
  DashboardTemplate,
  TemplateCategory,
  TemplateCategoryInfo,
} from "../../application/services/DashboardTemplate.service";

@ApiTags("Dashboard Templates")
@ApiBearerAuth()
@Controller("dashboard-templates")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class DashboardTemplateController {
  constructor(private readonly templateService: DashboardTemplateService) {}

  @Get()
  @RequirePermissions("dashboard:read")
  @ApiOperation({ summary: "List all dashboard templates" })
  @ApiQuery({ name: "category", enum: TemplateCategory, required: false })
  @ApiQuery({ name: "search", required: false })
  @ApiResponse({ status: 200, description: "List of templates" })
  list(
    @Query("category") category?: TemplateCategory,
    @Query("search") search?: string,
  ): DashboardTemplate[] {
    if (search) {
      return this.templateService.searchTemplates(search);
    }

    if (category) {
      return this.templateService.getTemplatesByCategory(category);
    }

    return this.templateService.getTemplates();
  }

  @Get("categories")
  @ApiOperation({ summary: "List template categories with details" })
  @ApiResponse({
    status: 200,
    description: "List of categories with counts and info",
  })
  getCategories(): TemplateCategoryInfo[] {
    return this.templateService.getCategories();
  }

  @Get("mandatory")
  @ApiOperation({
    summary: "Get mandatory default templates (OTEL, Monitoring, Kubernetes)",
  })
  @ApiResponse({ status: 200, description: "List of mandatory templates" })
  getMandatory(): DashboardTemplate[] {
    return this.templateService.getMandatoryTemplates();
  }

  @Get("featured")
  @ApiOperation({ summary: "Get featured templates for homepage display" })
  @ApiResponse({ status: 200, description: "List of featured templates" })
  getFeatured(): DashboardTemplate[] {
    return this.templateService.getFeaturedTemplates();
  }

  @Get("otel")
  @ApiOperation({ summary: "Get OpenTelemetry templates" })
  @ApiResponse({ status: 200, description: "List of OTEL templates" })
  getOtel(): DashboardTemplate[] {
    return this.templateService.getOtelTemplates();
  }

  @Get("monitoring")
  @ApiOperation({ summary: "Get Monitoring templates" })
  @ApiResponse({ status: 200, description: "List of monitoring templates" })
  getMonitoring(): DashboardTemplate[] {
    return this.templateService.getMonitoringTemplates();
  }

  @Get("kubernetes")
  @ApiOperation({ summary: "Get Kubernetes templates" })
  @ApiResponse({ status: 200, description: "List of Kubernetes templates" })
  getKubernetes(): DashboardTemplate[] {
    return this.templateService.getKubernetesTemplates();
  }

  @Get("grouped")
  @ApiOperation({ summary: "Get all templates grouped by category" })
  @ApiResponse({ status: 200, description: "Templates grouped by category" })
  getGrouped(): Record<TemplateCategory, DashboardTemplate[]> {
    return this.templateService.getTemplatesGrouped();
  }

  @Get(":id")
  @ApiOperation({ summary: "Get template by ID" })
  @ApiParam({ name: "id", description: "Template ID" })
  @ApiResponse({ status: 200, description: "Template details" })
  @ApiResponse({ status: 404, description: "Template not found" })
  getById(@Param("id") id: string): DashboardTemplate {
    const template = this.templateService.getTemplateById(id);

    if (!template) {
      throw new NotFoundException(`Template not found: ${id}`);
    }

    return template;
  }
}
