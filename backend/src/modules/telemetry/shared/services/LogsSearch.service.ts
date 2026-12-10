import { Injectable, Inject, Logger } from "@nestjs/common";
import {
  LOGS_REPOSITORY,
  ILogsRepository,
  LogQueryFilter,
  LogEntry,
} from "../../logs/domain/repositories/ILogsRepository";

export interface FullTextSearchOptions {
  query: string;
  filter: LogQueryFilter;
  highlight?: boolean;
  highlightTag?: { open: string; close: string };
  fuzzy?: boolean;
  fields?: string[];
  limit?: number;
  offset?: number;
}

export interface SearchResult {
  logs: LogEntryWithHighlights[];
  total: number;
  took: number;
  facets?: SearchFacets;
}

export interface LogEntryWithHighlights extends LogEntry {
  highlights?: {
    body?: string[];
    attributes?: Record<string, string[]>;
  };
  score?: number;
}

export interface SearchFacets {
  services: { name: string; count: number }[];
  severities: { name: string; count: number }[];
  timeHistogram: { timestamp: Date; count: number }[];
}

export interface LogContext {
  before: LogEntry[];
  log: LogEntry;
  after: LogEntry[];
}

@Injectable()
export class LogsSearchService {
  private readonly logger = new Logger(LogsSearchService.name);

  constructor(
    @Inject(LOGS_REPOSITORY)
    private readonly logsRepository: ILogsRepository,
  ) {}

  /**
   * Full-text search with highlighting and facets
   */
  async fullTextSearch(options: FullTextSearchOptions): Promise<SearchResult> {
    const startTime = Date.now();

    this.logger.debug(`Full-text search: "${options.query}"`);

    // Perform the search
    const result = await this.logsRepository.search(
      options.query,
      options.filter,
      options.limit || 100,
    );

    // Add highlights if requested
    const logsWithHighlights: LogEntryWithHighlights[] = options.highlight
      ? result.logs.map((log) =>
          this.addHighlights(log, options.query, options.highlightTag),
        )
      : result.logs;

    // Calculate facets
    const facets = await this.calculateFacets(options.filter);

    return {
      logs: logsWithHighlights,
      total: result.total,
      took: Date.now() - startTime,
      facets,
    };
  }

  /**
   * Get surrounding logs for context
   */
  async getLogContext(
    logTimestamp: Date,
    filter: Omit<LogQueryFilter, "from" | "to">,
    contextLines: number = 10,
  ): Promise<LogContext> {
    this.logger.debug(
      `Getting context for log at ${logTimestamp.toISOString()}`,
    );

    // Get logs before
    const beforeFilter: LogQueryFilter = {
      ...filter,
      from: new Date(logTimestamp.getTime() - 60 * 60 * 1000), // 1 hour before
      to: new Date(logTimestamp.getTime() - 1),
    };
    const beforeResult = await this.logsRepository.query(
      beforeFilter,
      contextLines,
    );
    const before = beforeResult.logs.reverse(); // Most recent first

    // Get the actual log
    const logFilter: LogQueryFilter = {
      ...filter,
      from: logTimestamp,
      to: new Date(logTimestamp.getTime() + 1),
    };
    const logResult = await this.logsRepository.query(logFilter, 1);

    // Get logs after
    const afterFilter: LogQueryFilter = {
      ...filter,
      from: new Date(logTimestamp.getTime() + 1),
      to: new Date(logTimestamp.getTime() + 60 * 60 * 1000), // 1 hour after
    };
    const afterResult = await this.logsRepository.query(
      afterFilter,
      contextLines,
    );

    return {
      before,
      log: logResult.logs[0],
      after: afterResult.logs,
    };
  }

  /**
   * Aggregate logs by field
   */
  async aggregateByField(
    filter: LogQueryFilter,
    field: string,
    limit: number = 10,
  ): Promise<{ value: string; count: number }[]> {
    this.logger.debug(`Aggregating logs by ${field}`);

    const result = await this.logsRepository.query(filter, 10000);

    // Count by field value
    const counts = new Map<string, number>();

    for (const log of result.logs) {
      let value: string;

      if (field === "serviceName") {
        value = log.serviceName;
      } else if (field === "severityText") {
        value = log.severityText;
      } else if (log.logAttributes[field]) {
        value = log.logAttributes[field];
      } else if (log.resourceAttributes[field]) {
        value = log.resourceAttributes[field];
      } else {
        continue;
      }

      counts.set(value, (counts.get(value) || 0) + 1);
    }

    return Array.from(counts.entries())
      .map(([value, count]) => ({ value, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, limit);
  }

  /**
   * Find similar logs (pattern matching)
   */
  async findSimilarLogs(
    log: LogEntry,
    filter: Omit<LogQueryFilter, "query">,
    limit: number = 10,
  ): Promise<LogEntryWithHighlights[]> {
    this.logger.debug(
      `Finding logs similar to: ${log.body.substring(0, 50)}...`,
    );

    // Extract patterns from the log body
    const patterns = this.extractPatterns(log.body);

    if (patterns.length === 0) {
      return [];
    }

    // Search for similar logs
    const searchFilter: LogQueryFilter = {
      ...filter,
      serviceName: log.serviceName,
    };

    const result = await this.logsRepository.search(
      patterns.join(" OR "),
      searchFilter,
      limit,
    );

    return result.logs.map((l) => ({
      ...l,
      score: this.calculateSimilarity(log.body, l.body),
    }));
  }

  /**
   * Get log volume histogram
   */
  async getVolumeHistogram(
    filter: LogQueryFilter,
    interval: "1m" | "5m" | "15m" | "1h" | "1d" = "5m",
  ): Promise<{ timestamp: Date; count: number }[]> {
    const result = await this.logsRepository.query(filter, 100000);

    const intervalMs = this.intervalToMs(interval);
    const buckets = new Map<number, number>();

    for (const log of result.logs) {
      const bucketTime =
        Math.floor(log.timestamp.getTime() / intervalMs) * intervalMs;
      buckets.set(bucketTime, (buckets.get(bucketTime) || 0) + 1);
    }

    return Array.from(buckets.entries())
      .map(([time, count]) => ({ timestamp: new Date(time), count }))
      .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
  }

  /**
   * Parse and extract structured data from log body
   */
  parseLogBody(body: string): Record<string, unknown> {
    // Try JSON parsing first
    try {
      return JSON.parse(body);
    } catch {
      // Not JSON
    }

    // Try key=value parsing
    const kvPattern = /(\w+)=("([^"]*)"|'([^']*)'|(\S+))/g;
    const result: Record<string, string> = {};
    let match;

    while ((match = kvPattern.exec(body)) !== null) {
      const key = match[1];
      const value = match[3] || match[4] || match[5];
      result[key] = value;
    }

    if (Object.keys(result).length > 0) {
      return result;
    }

    // Return original body as message
    return { message: body };
  }

  private addHighlights(
    log: LogEntry,
    query: string,
    tag?: { open: string; close: string },
  ): LogEntryWithHighlights {
    const openTag = tag?.open || "<mark>";
    const closeTag = tag?.close || "</mark>";

    const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
    const highlights: LogEntryWithHighlights["highlights"] = {};

    // Highlight body
    if (log.body) {
      const bodyHighlights = this.highlightText(
        log.body,
        terms,
        openTag,
        closeTag,
      );
      if (bodyHighlights.length > 0) {
        highlights.body = bodyHighlights;
      }
    }

    // Highlight attributes
    const attrHighlights: Record<string, string[]> = {};
    for (const [key, value] of Object.entries(log.logAttributes)) {
      const highlighted = this.highlightText(value, terms, openTag, closeTag);
      if (highlighted.length > 0) {
        attrHighlights[key] = highlighted;
      }
    }
    if (Object.keys(attrHighlights).length > 0) {
      highlights.attributes = attrHighlights;
    }

    return {
      ...log,
      highlights: Object.keys(highlights).length > 0 ? highlights : undefined,
    };
  }

  private highlightText(
    text: string,
    terms: string[],
    openTag: string,
    closeTag: string,
  ): string[] {
    const matches: string[] = [];
    const lowerText = text.toLowerCase();

    for (const term of terms) {
      let index = lowerText.indexOf(term);
      while (index !== -1) {
        const start = Math.max(0, index - 50);
        const end = Math.min(text.length, index + term.length + 50);
        let snippet = text.substring(start, end);

        // Add ellipsis if truncated
        if (start > 0) snippet = "..." + snippet;
        if (end < text.length) snippet = snippet + "...";

        // Highlight the term
        const highlighted = snippet.replace(
          new RegExp(`(${term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "gi"),
          `${openTag}$1${closeTag}`,
        );

        matches.push(highlighted);
        index = lowerText.indexOf(term, index + 1);
      }
    }

    return matches.slice(0, 3); // Return up to 3 highlights
  }

  private async calculateFacets(filter: LogQueryFilter): Promise<SearchFacets> {
    const stats = await this.logsRepository.getStats(filter);

    const services = Object.entries(stats.byService).map(([name, count]) => ({
      name,
      count,
    }));

    const severities = Object.entries(stats.bySeverity).map(
      ([name, count]) => ({
        name,
        count,
      }),
    );

    const timeHistogram = await this.getVolumeHistogram(filter, "1h");

    return {
      services: services.sort((a, b) => b.count - a.count),
      severities: severities.sort((a, b) => b.count - a.count),
      timeHistogram,
    };
  }

  private extractPatterns(text: string): string[] {
    // Extract meaningful patterns for similarity search
    const patterns: string[] = [];

    // Extract words longer than 4 characters
    const words = text.match(/\b\w{4,}\b/g) || [];
    patterns.push(...words.slice(0, 5));

    // Extract error codes or IDs
    const codes = text.match(/[A-Z]{2,}[-_]\d+/g) || [];
    patterns.push(...codes);

    return [...new Set(patterns)];
  }

  private calculateSimilarity(text1: string, text2: string): number {
    const words1 = new Set(text1.toLowerCase().split(/\s+/));
    const words2 = new Set(text2.toLowerCase().split(/\s+/));

    const intersection = new Set([...words1].filter((x) => words2.has(x)));
    const union = new Set([...words1, ...words2]);

    return intersection.size / union.size;
  }

  private intervalToMs(interval: string): number {
    switch (interval) {
      case "1m":
        return 60 * 1000;
      case "5m":
        return 5 * 60 * 1000;
      case "15m":
        return 15 * 60 * 1000;
      case "1h":
        return 60 * 60 * 1000;
      case "1d":
        return 24 * 60 * 60 * 1000;
      default:
        return 5 * 60 * 1000;
    }
  }
}
