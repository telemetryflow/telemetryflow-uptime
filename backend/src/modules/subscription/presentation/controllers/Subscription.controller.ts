import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
  HttpCode,
  HttpStatus,
  NotFoundException,
  ForbiddenException,
} from "@nestjs/common";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
} from "@nestjs/swagger";
import { JwtAuthGuard } from "../../../auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "../../../auth/guards/permissions.guard";
import { RequirePermissions } from "../../../auth/decorators/permissions.decorator";
import { SubscriptionService } from "../../infrastructure/services/SubscriptionService";
import { RetentionEnforcementService } from "../../../retention/application/services/RetentionEnforcement.service";
import {
  CreateSubscriptionDto,
  ChangePlanDto,
  CancelSubscriptionDto,
  PauseSubscriptionDto,
  IncrementUsageDto,
  ListInvoicesQueryDto,
  PlanResponseDto,
  SubscriptionResponseDto,
  UsageResponseDto,
  UsageLimitCheckResponseDto,
  InvoiceResponseDto,
} from "../dto/Subscription.dto";
import { UsageMetricType } from "../../domain/aggregates/Usage";
import { AuthenticatedUser } from "../../../auth/interfaces/jwt-payload.interface";

type AuthenticatedRequest = { user: AuthenticatedUser };

@ApiTags("Subscription")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller("subscription")
export class SubscriptionController {
  constructor(
    private readonly subscriptionService: SubscriptionService,
    private readonly retentionEnforcementService: RetentionEnforcementService,
  ) {}

  /**
   * Resolve the caller's organization id, failing closed when the token carries
   * no org claim so a null value is never passed through as a query scope.
   */
  private requireOrganizationId(req: AuthenticatedRequest): string {
    const organizationId = req.user?.organizationId;
    if (!organizationId) {
      throw new ForbiddenException("User must belong to an organization");
    }
    return organizationId;
  }

  // ==================== Plan Endpoints ====================

  @Get("plans")
  @ApiOperation({ summary: "List all available plans" })
  @ApiResponse({
    status: 200,
    description: "List of plans",
    type: [PlanResponseDto],
  })
  async listPlans() {
    const plans = await this.subscriptionService.getAllPlans();
    const data: PlanResponseDto[] = plans.map((plan) => ({
      id: plan.id,
      name: plan.name,
      type: plan.type,
      description: plan.description,
      features: plan.features,
      pricing: plan.pricing,
      isActive: plan.isActive,
      isDefault: plan.isDefault,
      trialDays: plan.trialDays,
      monthlyPrice: plan.getMonthlyPrice(),
      yearlyPrice: plan.getYearlyPrice(),
    }));
    return { status: "success", data };
  }

  @Get("plans/:id")
  @ApiOperation({ summary: "Get plan by ID" })
  @ApiParam({ name: "id", type: "string" })
  @ApiResponse({
    status: 200,
    description: "Plan details",
    type: PlanResponseDto,
  })
  @ApiResponse({ status: 404, description: "Plan not found" })
  async getPlan(@Param("id") id: string) {
    const plan = await this.subscriptionService.getPlanById(id);
    if (!plan) {
      throw new NotFoundException("Plan not found");
    }
    const data: PlanResponseDto = {
      id: plan.id,
      name: plan.name,
      type: plan.type,
      description: plan.description,
      features: plan.features,
      pricing: plan.pricing,
      isActive: plan.isActive,
      isDefault: plan.isDefault,
      trialDays: plan.trialDays,
      monthlyPrice: plan.getMonthlyPrice(),
      yearlyPrice: plan.getYearlyPrice(),
    };
    return { status: "success", data };
  }

  // ==================== Subscription Endpoints ====================

  @Get()
  @ApiOperation({ summary: "Get current organization subscription" })
  @ApiResponse({
    status: 200,
    description: "Subscription details",
    type: SubscriptionResponseDto,
  })
  @ApiResponse({ status: 404, description: "Subscription not found" })
  async getSubscription(@Request() req: any) {
    const organizationId = this.requireOrganizationId(req);
    const subscription =
      await this.subscriptionService.getSubscription(organizationId);
    if (!subscription) {
      return { status: "success", data: null };
    }
    return {
      status: "success",
      data: this.mapSubscriptionToResponse(subscription),
    };
  }

  @Post()
  @RequirePermissions("subscription:manage")
  @ApiOperation({ summary: "Create subscription for organization" })
  @ApiResponse({
    status: 201,
    description: "Subscription created",
    type: SubscriptionResponseDto,
  })
  async createSubscription(
    @Request() req: AuthenticatedRequest,
    @Body() dto: CreateSubscriptionDto,
  ) {
    const organizationId = this.requireOrganizationId(req);
    const subscription = await this.subscriptionService.createSubscription({
      organizationId,
      planType: dto.planType,
      billingCycle: dto.billingCycle,
      withTrial: dto.withTrial,
    });
    return {
      status: "success",
      data: this.mapSubscriptionToResponse(subscription),
    };
  }

  @Put("plan")
  @RequirePermissions("subscription:manage")
  @ApiOperation({ summary: "Change subscription plan" })
  @ApiResponse({
    status: 200,
    description: "Plan changed",
    type: SubscriptionResponseDto,
  })
  async changePlan(@Request() req: any, @Body() dto: ChangePlanDto) {
    const organizationId = this.requireOrganizationId(req);
    const currentSubscription =
      await this.subscriptionService.getSubscription(organizationId);
    if (!currentSubscription) {
      throw new NotFoundException("Subscription not found");
    }

    const subscription = await this.subscriptionService.changePlan({
      subscriptionId: currentSubscription.id,
      newPlanType: dto.planType,
      billingCycle: dto.billingCycle,
      immediate: dto.immediate,
    });
    return {
      status: "success",
      data: this.mapSubscriptionToResponse(subscription),
    };
  }

  @Post("cancel")
  @RequirePermissions("subscription:manage")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Cancel subscription" })
  @ApiResponse({
    status: 200,
    description: "Subscription canceled",
    type: SubscriptionResponseDto,
  })
  async cancelSubscription(
    @Request() req: AuthenticatedRequest,
    @Body() dto: CancelSubscriptionDto,
  ) {
    const organizationId = this.requireOrganizationId(req);
    const currentSubscription =
      await this.subscriptionService.getSubscription(organizationId);
    if (!currentSubscription) {
      throw new NotFoundException("Subscription not found");
    }

    const subscription = await this.subscriptionService.cancelSubscription(
      currentSubscription.id,
      dto.immediate,
    );
    return {
      status: "success",
      data: this.mapSubscriptionToResponse(subscription),
    };
  }

  @Post("reactivate")
  @RequirePermissions("subscription:manage")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Reactivate canceled subscription" })
  @ApiResponse({
    status: 200,
    description: "Subscription reactivated",
    type: SubscriptionResponseDto,
  })
  async reactivateSubscription(@Request() req: any) {
    const organizationId = this.requireOrganizationId(req);
    const currentSubscription =
      await this.subscriptionService.getSubscription(organizationId);
    if (!currentSubscription) {
      throw new NotFoundException("Subscription not found");
    }

    const subscription = await this.subscriptionService.reactivateSubscription(
      currentSubscription.id,
    );
    return {
      status: "success",
      data: this.mapSubscriptionToResponse(subscription),
    };
  }

  @Post("pause")
  @RequirePermissions("subscription:manage")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Pause subscription" })
  @ApiResponse({
    status: 200,
    description: "Subscription paused",
    type: SubscriptionResponseDto,
  })
  async pauseSubscription(
    @Request() req: AuthenticatedRequest,
    @Body() dto: PauseSubscriptionDto,
  ) {
    const organizationId = this.requireOrganizationId(req);
    const currentSubscription =
      await this.subscriptionService.getSubscription(organizationId);
    if (!currentSubscription) {
      throw new NotFoundException("Subscription not found");
    }

    const subscription = await this.subscriptionService.pauseSubscription(
      currentSubscription.id,
      dto.resumeAt,
    );
    return {
      status: "success",
      data: this.mapSubscriptionToResponse(subscription),
    };
  }

  @Post("resume")
  @RequirePermissions("subscription:manage")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Resume paused subscription" })
  @ApiResponse({
    status: 200,
    description: "Subscription resumed",
    type: SubscriptionResponseDto,
  })
  async resumeSubscription(@Request() req: any) {
    const organizationId = this.requireOrganizationId(req);
    const currentSubscription =
      await this.subscriptionService.getSubscription(organizationId);
    if (!currentSubscription) {
      throw new NotFoundException("Subscription not found");
    }

    const subscription = await this.subscriptionService.resumeSubscription(
      currentSubscription.id,
    );
    return {
      status: "success",
      data: this.mapSubscriptionToResponse(subscription),
    };
  }

  // ==================== Usage Endpoints ====================

  @Get("usage")
  @ApiOperation({ summary: "Get current usage" })
  @ApiResponse({
    status: 200,
    description: "Current usage",
    type: UsageResponseDto,
  })
  async getUsage(@Request() req: any) {
    const organizationId = this.requireOrganizationId(req);
    const usage =
      await this.subscriptionService.getCurrentUsage(organizationId);
    if (!usage) {
      return { status: "success", data: null };
    }

    // Enrich all ClickHouse data-volume metrics with real statistics
    // so numbers match the Retention Statistics page exactly.
    const realStats =
      await this.retentionEnforcementService.getDataVolumeStats(organizationId);
    const metrics = {
      ...usage.getAllMetrics(),
      LOG_INGESTION_GB: realStats.logIngestionGb,
      METRIC_DATA_POINTS: realStats.metricDataPoints,
      TRACE_SPANS: realStats.traceSpans,
      EXEMPLARS: realStats.exemplars,
      UPTIME_CHECKS: realStats.uptimeChecks,
      AUDIT_LOGS: realStats.auditLogs,
      KUBERNETES_METRICS: realStats.kubernetesMetrics,
      LLM_USAGE: realStats.llmUsage,
      NETWORK_MAP_CONNECTIONS: realStats.networkMapConnections,
      NETWORK_MAP_TRAFFIC: realStats.networkMapTraffic,
      SERVICE_MAP_METRICS: realStats.serviceMapMetrics,
      SIGNAL_CORRELATIONS: realStats.signalCorrelations,
      VM_METRICS: realStats.vmMetrics,
    };

    const data: UsageResponseDto = {
      id: usage.id,
      organizationId: usage.organizationId,
      subscriptionId: usage.subscriptionId,
      periodStart: usage.periodStart,
      periodEnd: usage.periodEnd,
      daysRemaining: usage.getDaysRemaining(),
      metrics,
      lastUpdated: usage.lastUpdated,
    };
    return { status: "success", data };
  }

  @Get("usage/check/:metricType")
  @ApiOperation({ summary: "Check usage limit for a metric" })
  @ApiParam({ name: "metricType", enum: UsageMetricType })
  @ApiResponse({
    status: 200,
    description: "Usage limit check result",
    type: UsageLimitCheckResponseDto,
  })
  async checkUsageLimit(
    @Request() req: AuthenticatedRequest,
    @Param("metricType") metricType: UsageMetricType,
  ) {
    const organizationId = this.requireOrganizationId(req);
    const data = await this.subscriptionService.checkUsageLimit(
      organizationId,
      metricType,
    );
    return { status: "success", data };
  }

  @Post("usage/increment")
  @RequirePermissions("subscription:manage")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Increment usage metric" })
  @ApiResponse({ status: 200, description: "Usage incremented" })
  async incrementUsage(@Request() req: any, @Body() dto: IncrementUsageDto) {
    const organizationId = this.requireOrganizationId(req);
    await this.subscriptionService.incrementUsage(
      organizationId,
      dto.metricType,
      dto.amount || 1,
    );
    return { status: "success", data: { success: true } };
  }

  // ==================== Invoice Endpoints ====================

  @Get("invoices")
  @ApiOperation({ summary: "List invoices" })
  @ApiResponse({
    status: 200,
    description: "List of invoices",
    type: [InvoiceResponseDto],
  })
  async listInvoices(
    @Request() req: AuthenticatedRequest,
    @Query() query: ListInvoicesQueryDto,
  ) {
    const organizationId = this.requireOrganizationId(req);
    const invoices = await this.subscriptionService.getInvoices(
      organizationId,
      {
        status: query.status,
        limit: query.limit,
        offset: query.offset,
      },
    );
    return {
      status: "success",
      data: invoices.map((invoice) => this.mapInvoiceToResponse(invoice)),
    };
  }

  @Get("invoices/:id")
  @ApiOperation({ summary: "Get invoice by ID" })
  @ApiParam({ name: "id", type: "string" })
  @ApiResponse({
    status: 200,
    description: "Invoice details",
    type: InvoiceResponseDto,
  })
  @ApiResponse({ status: 404, description: "Invoice not found" })
  async getInvoice(@Request() req: any, @Param("id") id: string) {
    const organizationId = this.requireOrganizationId(req);
    const invoice = await this.subscriptionService.getInvoiceById(id);
    if (!invoice) {
      throw new NotFoundException("Invoice not found");
    }
    if (invoice.organizationId !== organizationId) {
      throw new ForbiddenException("Access denied");
    }
    return { status: "success", data: this.mapInvoiceToResponse(invoice) };
  }

  // ==================== Mappers ====================

  private mapSubscriptionToResponse(
    subscription: any,
  ): SubscriptionResponseDto {
    return {
      id: subscription.id,
      organizationId: subscription.organizationId,
      planId: subscription.planId,
      planType: subscription.planType,
      status: subscription.status,
      billingCycle: subscription.billingCycle,
      currentPeriodStart: subscription.currentPeriodStart,
      currentPeriodEnd: subscription.currentPeriodEnd,
      trialStart: subscription.trialStart,
      trialEnd: subscription.trialEnd,
      canceledAt: subscription.canceledAt,
      cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
      daysRemainingInPeriod: subscription.getDaysRemainingInPeriod(),
      daysRemainingInTrial: subscription.isTrialing()
        ? subscription.getDaysRemainingInTrial()
        : undefined,
      isActive: subscription.isActive(),
      isTrialing: subscription.isTrialing(),
      createdAt: subscription.createdAt,
      updatedAt: subscription.updatedAt,
    };
  }

  private mapInvoiceToResponse(invoice: any): InvoiceResponseDto {
    return {
      id: invoice.id,
      organizationId: invoice.organizationId,
      subscriptionId: invoice.subscriptionId,
      invoiceNumber: invoice.invoiceNumber,
      status: invoice.status,
      currency: invoice.currency,
      subtotal: invoice.subtotal,
      tax: invoice.tax,
      taxRate: invoice.taxRate,
      discount: invoice.discount,
      total: invoice.total,
      amountPaid: invoice.amountPaid,
      amountDue: invoice.amountDue,
      formattedTotal: invoice.getFormattedTotal(),
      formattedAmountDue: invoice.getFormattedAmountDue(),
      lineItems: invoice.lineItems,
      periodStart: invoice.periodStart,
      periodEnd: invoice.periodEnd,
      dueDate: invoice.dueDate,
      paidAt: invoice.paidAt,
      hostedInvoiceUrl: invoice.hostedInvoiceUrl,
      pdfUrl: invoice.pdfUrl,
      isOverdue: invoice.isOverdue(),
      daysUntilDue: invoice.getDaysUntilDue(),
      createdAt: invoice.createdAt,
    };
  }
}
