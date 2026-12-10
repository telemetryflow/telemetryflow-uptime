-- Service Map ClickHouse Migration
-- Creates table for high-volume time-series metrics

CREATE TABLE IF NOT EXISTS service_map_metrics (
    id UUID DEFAULT generateUUIDv4(),
    service_id UUID NOT NULL,
    service_name String NOT NULL,
    service_type String NOT NULL,
    health_score Float32 NOT NULL,
    uptime Float32 NOT NULL,
    avg_latency Float32 NOT NULL,
    error_rate Float32 NOT NULL,
    request_rate Float32 NOT NULL,
    timestamp DateTime64(3) NOT NULL,
    organization_id UUID NOT NULL,
    workspace_id Nullable(UUID),
    metadata String DEFAULT '{}',
    created_at DateTime64(3) DEFAULT now64(3)
)
ENGINE = MergeTree()
PARTITION BY toYYYYMM(timestamp)
ORDER BY (organization_id, service_id, timestamp)
TTL timestamp + INTERVAL 90 DAY
SETTINGS index_granularity = 8192;

-- Create materialized view for hourly aggregates
CREATE MATERIALIZED VIEW IF NOT EXISTS service_map_metrics_hourly
ENGINE = SummingMergeTree()
PARTITION BY toYYYYMM(hour)
ORDER BY (organization_id, service_id, hour)
AS SELECT
    organization_id,
    service_id,
    service_name,
    service_type,
    toStartOfHour(timestamp) as hour,
    avg(health_score) as avg_health_score,
    avg(uptime) as avg_uptime,
    avg(avg_latency) as avg_latency,
    avg(error_rate) as avg_error_rate,
    avg(request_rate) as avg_request_rate,
    count() as sample_count
FROM service_map_metrics
GROUP BY organization_id, service_id, service_name, service_type, hour;

-- Create materialized view for daily aggregates
CREATE MATERIALIZED VIEW IF NOT EXISTS service_map_metrics_daily
ENGINE = SummingMergeTree()
PARTITION BY toYYYYMM(day)
ORDER BY (organization_id, service_id, day)
AS SELECT
    organization_id,
    service_id,
    service_name,
    service_type,
    toDate(timestamp) as day,
    avg(health_score) as avg_health_score,
    avg(uptime) as avg_uptime,
    avg(avg_latency) as avg_latency,
    avg(error_rate) as avg_error_rate,
    avg(request_rate) as avg_request_rate,
    count() as sample_count
FROM service_map_metrics
GROUP BY organization_id, service_id, service_name, service_type, day;
