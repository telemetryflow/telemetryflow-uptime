import { Span } from '../../domain/repositories/ITracesRepository';

export class TracesQueryResponseDto {
  traces: Span[];
  total: number;

  constructor(traces: Span[], total: number) {
    this.traces = traces;
    this.total = total;
  }
}

export class TraceDetailResponseDto {
  spans: Span[];

  constructor(spans: Span[]) {
    this.spans = spans;
  }
}
