import { ApiProperty } from '@nestjs/swagger';

export class FirewallOverviewSummaryDto {
  @ApiProperty() devices: number;
  @ApiProperty() threatsToday: number;
  @ApiProperty() criticalThreats: number;
  @ApiProperty() blockedToday: number;
  @ApiProperty() allowedToday: number;
  @ApiProperty() unusedRules: number;
  @ApiProperty() permissiveRules: number;
}

export class ThreatTypeCountDto {
  @ApiProperty() type: string;
  @ApiProperty() count: number;
}

export class TopSourceDto {
  @ApiProperty() srcIp: string;
  @ApiProperty() count: number;
}

export class FirewallOverviewDto {
  @ApiProperty({ type: FirewallOverviewSummaryDto })
  summary: FirewallOverviewSummaryDto;

  @ApiProperty({ type: [ThreatTypeCountDto] })
  topThreatTypes: ThreatTypeCountDto[];

  @ApiProperty({ type: [TopSourceDto] })
  topSources: TopSourceDto[];
}

export class FirewallDeviceDto {
  @ApiProperty() id: string;
  @ApiProperty() name: string;
  @ApiProperty() vendor: string;
  @ApiProperty({ required: false }) model?: string;
  @ApiProperty() mgmtIp: string;
  @ApiProperty() haStatus: string;
  @ApiProperty() status: string;
  @ApiProperty({ required: false }) lastSeenAt?: string;
}

export class FirewallRuleDto {
  @ApiProperty() id: string;
  @ApiProperty() deviceId: string;
  @ApiProperty() ruleName: string;
  @ApiProperty() seq: number;
  @ApiProperty() source: string;
  @ApiProperty() destination: string;
  @ApiProperty() service: string;
  @ApiProperty() action: string;
  @ApiProperty() enabled: boolean;
  @ApiProperty() hitCount: number;
  @ApiProperty() unused: boolean;
  @ApiProperty() shadowed: boolean;
  @ApiProperty({ required: false }) shadowedBy?: string;
  @ApiProperty() permissive: boolean;
  @ApiProperty() duplicate: boolean;
  @ApiProperty({ required: false }) lastHitAt?: string;
}
