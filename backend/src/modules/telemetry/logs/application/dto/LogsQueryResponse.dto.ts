import { LogEntry } from '../../domain/repositories/ILogsRepository';

export class LogsQueryResponseDto {
  logs: LogEntry[];
  total: number;

  constructor(logs: LogEntry[], total: number) {
    this.logs = logs;
    this.total = total;
  }
}

export class LogFieldsResponseDto {
  services: string[];

  constructor(services: string[]) {
    this.services = services;
  }
}
