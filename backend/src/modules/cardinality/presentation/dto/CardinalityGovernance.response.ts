import { ApiProperty } from "@nestjs/swagger";

/** One agent dimension policy row. */
export class AgentDimensionPolicyResponse {
  @ApiProperty() id!: string;
  @ApiProperty() organizationId!: string;
  @ApiProperty() collectorCapability!: string;
  @ApiProperty({ type: [String] }) allowlist!: string[];
  @ApiProperty({ type: "array", items: { type: "object" } })
  caps!: Array<{ attribute: string; maxUnique: number }>;
  @ApiProperty({ type: "array", items: { type: "object" } })
  normalizationRules!: Array<Record<string, unknown>>;
  @ApiProperty() version!: number;
  @ApiProperty({ description: "pending | canary | active | superseded | rolled_back" })
  rolloutStatus!: string;
  @ApiProperty() isActive!: boolean;
  @ApiProperty() createdAt!: string;
  @ApiProperty() updatedAt!: string;
}

/** One distributed policy returned to a collector on config-sync. */
export class DistributedPolicyResponse {
  @ApiProperty() collectorCapability!: string;
  @ApiProperty() version!: number;
  @ApiProperty() rolloutStatus!: string;
  @ApiProperty({ type: [String] }) allowlist!: string[];
  @ApiProperty({ type: "array", items: { type: "object" } })
  caps!: Array<{ attribute: string; maxUnique: number }>;
  @ApiProperty({ type: "array", items: { type: "object" } })
  normalizationRules!: Array<Record<string, unknown>>;
  @ApiProperty() updatedAt!: string;
}

/** One org × signal cardinality budget row. */
export class CardinalityBudgetResponse {
  @ApiProperty() id!: string;
  @ApiProperty() organizationId!: string;
  @ApiProperty() signalType!: string;
  @ApiProperty({ nullable: true }) softLimit!: number | null;
  @ApiProperty({ nullable: true }) hardLimit!: number | null;
  @ApiProperty() notifyThresholdPct!: number;
  @ApiProperty() isActive!: boolean;
  @ApiProperty() createdAt!: string;
  @ApiProperty() updatedAt!: string;
}
