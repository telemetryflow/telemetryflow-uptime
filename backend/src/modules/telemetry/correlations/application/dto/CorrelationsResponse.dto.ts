import { SignalCorrelation } from '../../domain/repositories/ICorrelationsRepository';

export class CorrelationsResponseDto {
  correlations: SignalCorrelation[];
  total: number;

  constructor(correlations: SignalCorrelation[], total: number) {
    this.correlations = correlations;
    this.total = total;
  }
}
