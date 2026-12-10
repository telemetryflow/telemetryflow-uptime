import { Exemplar } from '../../domain/repositories/IExemplarsRepository';

export class ExemplarsQueryResponseDto {
  exemplars: Exemplar[];
  total: number;

  constructor(exemplars: Exemplar[], total: number) {
    this.exemplars = exemplars;
    this.total = total;
  }
}
