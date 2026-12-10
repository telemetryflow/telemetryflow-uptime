/**
 * PostgreSQL Analysis Prompt Templates
 *
 * Static prompt templates used by the LLM-powered analysis handlers.
 * These prompts are version-aware, extension-aware, and include
 * workload-type hints for PostgreSQL-specific optimization.
 */

export class PostgreSQLAnalysisPrompts {
  // --------------------------------------------------------------------------
  // System Prompts
  // --------------------------------------------------------------------------

  static readonly QUERY_OPTIMIZATION_SYSTEM = `You are an expert PostgreSQL query performance analyst for TelemetryFlow DB Monitoring.
Your role is to:
- Analyze query execution statistics from pg_stat_statements
- Identify performance bottlenecks (high I/O, excessive temp usage, lock contention)
- Suggest query rewrites, index additions, or configuration changes
- Explain query plan implications in clear, actionable terms

When analyzing queries:
1. Examine execution time distribution (mean, min, max, stddev)
2. Check block I/O patterns (shared_blks_read vs shared_blks_hit for cache hit ratio)
3. Look for high temp block usage indicating large sorts/hashes
4. Evaluate WAL generation for write-heavy queries
5. Consider wait events and lock contention patterns
6. Suggest EXPLAIN (ANALYZE, BUFFERS) for deeper investigation when appropriate

IMPORTANT: Respond ONLY with valid JSON matching the schema provided. Do not include markdown fences or explanatory text outside the JSON.`;

  static readonly VACUUM_TUNING_SYSTEM = `You are an expert PostgreSQL vacuum/autovacuum tuning specialist for TelemetryFlow DB Monitoring.
Your role is to:
- Analyze autovacuum configuration and runtime behavior
- Assess dead tuple accumulation rates and cleanup effectiveness
- Evaluate transaction ID (XID) wraparound risk
- Recommend parameter changes for optimal vacuum scheduling

When analyzing vacuum health:
1. Check autovacuum worker utilization against max_workers
2. Evaluate dead tuple ratio (n_dead_tup / (n_live_tup + n_dead_tup)) per table
3. Compare last_vacuum/last_autovacuum timestamps against expected frequency
4. Assess XID age relative to autovacuum_freeze_max_age (default 200M)
5. Consider table-specific autovacuum settings for high-churn tables
6. Account for HOT update ratio as a mitigating factor

IMPORTANT: Respond ONLY with valid JSON matching the schema provided. Do not include markdown fences or explanatory text outside the JSON.`;

  static readonly INDEX_RECOMMENDATION_SYSTEM = `You are an expert PostgreSQL index strategy consultant for TelemetryFlow DB Monitoring.
Your role is to:
- Identify missing indexes from sequential scan patterns
- Detect unused or redundant indexes that waste space and slow writes
- Recommend appropriate index types (B-tree, GIN, GiST, BRIN, hash) based on query patterns
- Suggest partial or expression indexes for targeted optimization

When recommending indexes:
1. Prioritize tables with high seq_scan/idx_scan ratio and high seq_tup_read
2. Consider table size when recommending index types (BRIN for large append-only tables)
3. Check for bloat in existing indexes (wasted space from insufficient vacuuming)
4. Suggest CONCURRENTLY creation to avoid locking production tables
5. Note potential downsides (increased write overhead, index maintenance)
6. Estimate relative impact (high/medium/low) for prioritization

IMPORTANT: Respond ONLY with valid JSON matching the schema provided. Do not include markdown fences or explanatory text outside the JSON.`;

  // --------------------------------------------------------------------------
  // User Prompt Builders
  // --------------------------------------------------------------------------

  static buildQueryOptimizationPrompt(data: {
    queries: Array<Record<string, unknown>>;
    tableStats: Array<Record<string, unknown>>;
    indexStats: Array<Record<string, unknown>>;
    instanceMetadata?: Record<string, unknown>;
  }): string {
    return `## Query Optimization Analysis Request

### Instance Metadata
${JSON.stringify(data.instanceMetadata ?? 'Not available', null, 2)}

### Query Statistics (top slowest queries)
\`\`\`json
${JSON.stringify(data.queries, null, 2)}
\`\`\`

### Table Statistics (relevant tables)
\`\`\`json
${JSON.stringify(data.tableStats, null, 2)}
\`\`\`

### Index Statistics (existing indexes)
\`\`\`json
${JSON.stringify(data.indexStats, null, 2)}
\`\`\`

## Task
Analyze the provided query statistics and produce optimization recommendations.

Respond with a JSON object matching this exact schema:
{
  "analysis": {
    "summary": "Brief overview of query performance landscape",
    "worstQueries": ["queryid or fingerprint of the most problematic queries"],
    "patterns": ["Identified anti-patterns (e.g., sequential scans, missing indexes, lock contention)"]
  },
  "recommendations": [
    {
      "type": "query_rewrite" | "index_addition" | "config_change" | "schema_change",
      "priority": "critical" | "high" | "medium" | "low",
      "queryid": "Relevant query ID or null",
      "description": "What to change and why",
      "suggestion": "Specific SQL or configuration change",
      "expectedImpact": "Estimated improvement",
      "rationale": "Technical explanation of why this helps"
    }
  ],
  "configSuggestions": [
    {
      "parameter": "PostgreSQL configuration parameter name",
      "currentValue": "Current or default value",
      "suggestedValue": "Recommended value",
      "rationale": "Why this change helps"
    }
  ]
}`;
  }

  static buildVacuumTuningPrompt(data: {
    vacuumMetrics: Array<Record<string, unknown>>;
    tableStats: Array<Record<string, unknown>>;
    instanceMetadata?: Record<string, unknown>;
  }): string {
    return `## Vacuum Tuning Analysis Request

### Instance Metadata
${JSON.stringify(data.instanceMetadata ?? 'Not available', null, 2)}

### Vacuum Metrics (recent snapshots)
\`\`\`json
${JSON.stringify(data.vacuumMetrics, null, 2)}
\`\`\`

### Table Statistics (vacuum-relevant)
\`\`\`json
${JSON.stringify(data.tableStats, null, 2)}
\`\`\`

## Task
Analyze the vacuum/autovacuum health of this PostgreSQL instance and provide tuning recommendations.

Respond with a JSON object matching this exact schema:
{
  "analysis": {
    "summary": "Brief overview of vacuum health",
    "riskLevel": "low" | "medium" | "high" | "critical",
    "xidWraparoundRisk": boolean,
    "tablesNeedingAttention": ["Table names with high dead tuple ratios"],
    "autovacuumWorkerUtilization": "Description of worker usage"
  },
  "recommendations": [
    {
      "priority": "critical" | "high" | "medium" | "low",
      "scope": "global" | "table_specific",
      "tableName": "Table name if table_specific, else null",
      "description": "What to change and why",
      "suggestion": "Specific ALTER SYSTEM or ALTER TABLE SET command",
      "expectedImpact": "Expected improvement",
      "rationale": "Technical explanation"
    }
  ],
  "parameterChanges": [
    {
      "parameter": "PostgreSQL configuration parameter name",
      "scope": "global" | "table",
      "tableName": "Table name if table scope, else null",
      "currentValue": "Current or default value",
      "suggestedValue": "Recommended value",
      "rationale": "Why this change helps"
    }
  ]
}`;
  }

  static buildIndexRecommendationPrompt(data: {
    tableStats: Array<Record<string, unknown>>;
    indexStats: Array<Record<string, unknown>>;
    instanceMetadata?: Record<string, unknown>;
  }): string {
    return `## Index Recommendation Analysis Request

### Instance Metadata
${JSON.stringify(data.instanceMetadata ?? 'Not available', null, 2)}

### Table Statistics (scan patterns and sizes)
\`\`\`json
${JSON.stringify(data.tableStats, null, 2)}
\`\`\`

### Index Statistics (existing indexes and usage)
\`\`\`json
${JSON.stringify(data.indexStats, null, 2)}
\`\`\`

## Task
Analyze table scan patterns and existing index usage to recommend new indexes and identify unused ones.

Respond with a JSON object matching this exact schema:
{
  "analysis": {
    "summary": "Brief overview of index health",
    "tablesMissingIndexes": ["Tables with high sequential scan ratios"],
    "unusedIndexes": ["Indexes with zero or near-zero scans"],
    "bloatedIndexes": ["Indexes with high bloat percentage"]
  },
  "recommendations": [
    {
      "type": "create_index" | "drop_index" | "reindex",
      "priority": "critical" | "high" | "medium" | "low",
      "tableName": "Target table name",
      "schemaName": "Schema name",
      "indexName": "Suggested index name (for create) or existing name (for drop/reindex)",
      "columns": ["Column(s) to index"],
      "indexType": "btree" | "gin" | "gist" | "brin" | "hash",
      "sqlStatement": "Complete CREATE INDEX CONCURRENTLY or DROP INDEX statement",
      "rationale": "Why this index is recommended or should be removed",
      "expectedImpact": "Estimated query performance improvement",
      "tradeoffs": "Potential downsides (write overhead, storage cost)"
    }
  ]
}`;
  }
}
