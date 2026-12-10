import { MetricDataPoint } from '../../domain/repositories/IMetricsRepository';

export class MetricsQueryResponseDto {
  metrics: MetricDataPoint[];
  total: number;

  constructor(metrics: MetricDataPoint[], total: number) {
    this.metrics = metrics;
    this.total = total;
  }
}

export class MetricNamesResponseDto {
  names: string[];

  constructor(names: string[]) {
    this.names = names;
  }
}
