import { ApiProperty } from "@nestjs/swagger";

/** Stat-row metrics for the Cardinality Explorer overview (8-stat row). */
export class CardinalityOverviewResponse {
  @ApiProperty() trackedColumns!: number;
  @ApiProperty() tablesTracked!: number;
  @ApiProperty() capabilitiesTracked!: number;
  @ApiProperty({ description: "Columns in the key tier (T1)" }) t1Count!: number;
  @ApiProperty({ description: "Columns in the skip-index tier (T2)" }) t2Count!: number;
  @ApiProperty({ description: "Columns in the derived tier (T3)" }) t3Count!: number;
  @ApiProperty({ description: "Columns in the payload tier (T4)" }) t4Count!: number;
  @ApiProperty({ description: "Columns in the sampled tier (T5)" }) t5Count!: number;
  @ApiProperty() topGrowerColumn!: string;
  @ApiProperty() topGrowerTable!: string;
  @ApiProperty({ description: "Highest observed 7d growth (%)" }) topGrowerGrowthPct!: number;
}

/** One profiled column row. */
export class CardinalityProfileResponse {
  @ApiProperty() tableName!: string;
  @ApiProperty() columnName!: string;
  @ApiProperty() signalType!: string;
  @ApiProperty() collectorCapability!: string;
  @ApiProperty() module!: string;
  @ApiProperty({ description: "Tier T1..T5" }) tier!: string;
  @ApiProperty({ description: "candidate | stable | moving" }) status!: string;
  @ApiProperty() uniqEstimate!: number;
  @ApiProperty() growthPct7d!: number;
  @ApiProperty() nonNullRatio!: number;
  @ApiProperty() filterQueryCount!: number;
  @ApiProperty() avgSelectivityEst!: number;
  @ApiProperty() p95ScanRows!: number;
  @ApiProperty({ description: "UTC datetime string" }) lastProfiledAt!: string;
}

/** One filter-usage row. */
export class FilterUsageResponse {
  @ApiProperty() tableName!: string;
  @ApiProperty() columnName!: string;
  @ApiProperty() signalType!: string;
  @ApiProperty() collectorCapability!: string;
  @ApiProperty() filterQueryCount!: number;
  @ApiProperty() avgSelectivityEst!: number;
  @ApiProperty() p95ScanRows!: number;
  @ApiProperty({ description: "UTC datetime string of latest interval" }) intervalStart!: string;
}

/** Heuristic storage + scan cost estimate for a proposed tier move (Wave 4). */
export class CardinalityCostEstimateResponse {
  @ApiProperty() indexBytesBefore!: number;
  @ApiProperty() indexBytesAfter!: number;
  @ApiProperty() storageDeltaBytes!: number;
  @ApiProperty() storageDeltaPct!: number;
  @ApiProperty() monthlyCostDeltaUsd!: number;
  @ApiProperty() scanReductionPct!: number;
  @ApiProperty({ description: "increase | decrease | neutral" }) direction!: string;
  @ApiProperty() isEstimate!: boolean;
}

/** A deterministic tier recommendation (Wave 4: + cost, hysteresis, decision). */
export class CardinalityRecommendationResponse {
  @ApiProperty() tableName!: string;
  @ApiProperty() columnName!: string;
  @ApiProperty() collectorCapability!: string;
  @ApiProperty() currentTier!: string;
  @ApiProperty() recommendedTier!: string;
  @ApiProperty() reason!: string;
  @ApiProperty({ description: "high | medium | low" }) priority!: string;
  @ApiProperty() uniqEstimate!: number;
  @ApiProperty() growthPct7d!: number;
  @ApiProperty() filterQueryCount!: number;
  @ApiProperty({ type: CardinalityCostEstimateResponse, nullable: true })
  costEstimate?: CardinalityCostEstimateResponse | null;
  @ApiProperty({ description: "Hysteresis gate — true when the signal is sustained" })
  sustained?: boolean;
  @ApiProperty() hysteresisReason?: string;
  @ApiProperty({ description: "none | proposed | approved | rejected | applied | rolled_back" })
  decisionStatus?: string;
  @ApiProperty({ nullable: true }) decisionId?: string | null;
}

/** One audited tier-change decision row (cardinality_changes). */
export class CardinalityChangeResponse {
  @ApiProperty() id!: string;
  @ApiProperty() organizationId!: string;
  @ApiProperty({ nullable: true }) catalogColumnId!: string | null;
  @ApiProperty() tableName!: string;
  @ApiProperty() columnName!: string;
  @ApiProperty({ nullable: true }) beforeTier!: string | null;
  @ApiProperty({ nullable: true }) afterTier!: string | null;
  @ApiProperty({ type: CardinalityCostEstimateResponse, nullable: true })
  costEstimate!: CardinalityCostEstimateResponse | null;
  @ApiProperty({
    nullable: true,
    description:
      "Measured cost recorded by the guarded DDL executor at apply time (Wave 5): actual index bytes vs estimate, variance %, verified flag, canary partition.",
  })
  costActual!: Record<string, unknown> | null;
  @ApiProperty({ description: "proposed | approved | rejected | applied | rolled_back" })
  status!: string;
  @ApiProperty({ nullable: true }) approvedBy!: string | null;
  @ApiProperty({ nullable: true }) appliedAt!: string | null;
  @ApiProperty() createdAt!: string;
  @ApiProperty() updatedAt!: string;
}
