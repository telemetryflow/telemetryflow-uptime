import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsString,
  IsEnum,
  IsOptional,
  IsBoolean,
  IsDate,
  IsUUID,
} from "class-validator";
import { Type, Transform } from "class-transformer";
import { PlanType, BillingCycle } from "../../domain/aggregates/Plan";
import { SubscriptionStatus } from "../../domain/aggregates/Subscription";
import { InvoiceStatus } from "../../domain/aggregates/Invoice";
import { UsageMetricType } from "../../domain/aggregates/Usage";

// ==================== Plan DTOs ====================

export class PlanFeatureDto {
  @ApiProperty()
  name: string;

  @ApiProperty()
  code: string;

  @ApiPropertyOptional({ nullable: true })
  limit: number | null;

  @ApiProperty()
  unit: string;
}

export class PlanPricingDto {
  @ApiProperty({ enum: BillingCycle })
  billingCycle: BillingCycle;

  @ApiProperty({ description: "Amount in cents" })
  amount: number;

  @ApiProperty()
  currency: string;

  @ApiPropertyOptional()
  discountPercent?: number;
}

export class PlanResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty({ enum: PlanType })
  type: PlanType;

  @ApiProperty()
  description: string;

  @ApiProperty({ type: [PlanFeatureDto] })
  features: PlanFeatureDto[];

  @ApiProperty({ type: [PlanPricingDto] })
  pricing: PlanPricingDto[];

  @ApiProperty()
  isActive: boolean;

  @ApiProperty()
  isDefault: boolean;

  @ApiProperty()
  trialDays: number;

  @ApiProperty()
  monthlyPrice: number;

  @ApiProperty()
  yearlyPrice: number;
}

// ==================== Subscription DTOs ====================

export class CreateSubscriptionDto {
  @ApiPropertyOptional({ enum: PlanType, default: PlanType.FREE })
  @IsOptional()
  @Transform(({ value }) => (typeof value === "string" ? value.toLowerCase() : value))
  @IsEnum(PlanType)
  planType?: PlanType;

  @ApiPropertyOptional({ enum: BillingCycle, default: BillingCycle.MONTHLY })
  @IsOptional()
  @Transform(({ value }) => (typeof value === "string" ? value.toLowerCase() : value))
  @IsEnum(BillingCycle)
  billingCycle?: BillingCycle;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  withTrial?: boolean;
}

export class ChangePlanDto {
  @ApiProperty({ enum: PlanType })
  @Transform(({ value }) => (typeof value === "string" ? value.toLowerCase() : value))
  @IsEnum(PlanType)
  planType: PlanType;

  @ApiPropertyOptional({ enum: BillingCycle })
  @IsOptional()
  @Transform(({ value }) => (typeof value === "string" ? value.toLowerCase() : value))
  @IsEnum(BillingCycle)
  billingCycle?: BillingCycle;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  immediate?: boolean;
}

export class CancelSubscriptionDto {
  @ApiPropertyOptional({
    default: false,
    description: "If true, cancel immediately. Otherwise cancel at period end.",
  })
  @IsOptional()
  @IsBoolean()
  immediate?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  reason?: string;
}

export class PauseSubscriptionDto {
  @ApiPropertyOptional({
    description: "Date to automatically resume the subscription",
  })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  resumeAt?: Date;
}

export class SubscriptionResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  organizationId: string;

  @ApiProperty()
  planId: string;

  @ApiProperty({ enum: PlanType })
  planType: PlanType;

  @ApiProperty({ enum: SubscriptionStatus })
  status: SubscriptionStatus;

  @ApiProperty({ enum: BillingCycle })
  billingCycle: BillingCycle;

  @ApiProperty()
  currentPeriodStart: Date;

  @ApiProperty()
  currentPeriodEnd: Date;

  @ApiPropertyOptional()
  trialStart?: Date;

  @ApiPropertyOptional()
  trialEnd?: Date;

  @ApiPropertyOptional()
  canceledAt?: Date;

  @ApiProperty()
  cancelAtPeriodEnd: boolean;

  @ApiProperty()
  daysRemainingInPeriod: number;

  @ApiPropertyOptional()
  daysRemainingInTrial?: number;

  @ApiProperty()
  isActive: boolean;

  @ApiProperty()
  isTrialing: boolean;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}

// ==================== Usage DTOs ====================

export class IncrementUsageDto {
  @ApiProperty({ enum: UsageMetricType })
  @Transform(({ value }) => (typeof value === "string" ? value.toLowerCase() : value))
  @IsEnum(UsageMetricType)
  metricType: UsageMetricType;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  amount?: number;
}

export class UsageMetricDto {
  @ApiProperty()
  metricType: string;

  @ApiProperty()
  current: number;

  @ApiPropertyOptional({ nullable: true })
  limit: number | null;

  @ApiProperty()
  percentUsed: number;

  @ApiProperty()
  allowed: boolean;
}

export class UsageResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  organizationId: string;

  @ApiProperty()
  subscriptionId: string;

  @ApiProperty()
  periodStart: Date;

  @ApiProperty()
  periodEnd: Date;

  @ApiProperty()
  daysRemaining: number;

  @ApiProperty({ type: "object", additionalProperties: { type: "number" } })
  metrics: Record<string, number>;

  @ApiProperty()
  lastUpdated: Date;
}

export class UsageLimitCheckResponseDto {
  @ApiProperty()
  allowed: boolean;

  @ApiProperty()
  current: number;

  @ApiPropertyOptional({ nullable: true })
  limit: number | null;

  @ApiProperty()
  percentUsed: number;
}

// ==================== Invoice DTOs ====================

export class InvoiceLineItemDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  description: string;

  @ApiProperty()
  quantity: number;

  @ApiProperty({ description: "Unit amount in cents" })
  unitAmount: number;

  @ApiProperty({ description: "Total amount in cents" })
  amount: number;

  @ApiPropertyOptional()
  periodStart?: Date;

  @ApiPropertyOptional()
  periodEnd?: Date;
}

export class InvoiceResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  organizationId: string;

  @ApiProperty()
  subscriptionId: string;

  @ApiProperty()
  invoiceNumber: string;

  @ApiProperty({ enum: InvoiceStatus })
  status: InvoiceStatus;

  @ApiProperty()
  currency: string;

  @ApiProperty({ description: "Subtotal in cents" })
  subtotal: number;

  @ApiProperty({ description: "Tax in cents" })
  tax: number;

  @ApiProperty({ description: "Tax rate as percentage" })
  taxRate: number;

  @ApiProperty({ description: "Discount in cents" })
  discount: number;

  @ApiProperty({ description: "Total in cents" })
  total: number;

  @ApiProperty({ description: "Amount paid in cents" })
  amountPaid: number;

  @ApiProperty({ description: "Amount due in cents" })
  amountDue: number;

  @ApiProperty({ description: 'Formatted total (e.g., "49.00")' })
  formattedTotal: string;

  @ApiProperty({ description: 'Formatted amount due (e.g., "49.00")' })
  formattedAmountDue: string;

  @ApiProperty({ type: [InvoiceLineItemDto] })
  lineItems: InvoiceLineItemDto[];

  @ApiProperty()
  periodStart: Date;

  @ApiProperty()
  periodEnd: Date;

  @ApiProperty()
  dueDate: Date;

  @ApiPropertyOptional()
  paidAt?: Date;

  @ApiPropertyOptional()
  hostedInvoiceUrl?: string;

  @ApiPropertyOptional()
  pdfUrl?: string;

  @ApiProperty()
  isOverdue: boolean;

  @ApiProperty()
  daysUntilDue: number;

  @ApiProperty()
  createdAt: Date;
}

export class ListInvoicesQueryDto {
  @ApiPropertyOptional({ enum: InvoiceStatus })
  @IsOptional()
  @Transform(({ value }) => (typeof value === "string" ? value.toLowerCase() : value))
  @IsEnum(InvoiceStatus)
  status?: InvoiceStatus;

  @ApiPropertyOptional({ default: 50 })
  @IsOptional()
  limit?: number;

  @ApiPropertyOptional({ default: 0 })
  @IsOptional()
  offset?: number;
}
