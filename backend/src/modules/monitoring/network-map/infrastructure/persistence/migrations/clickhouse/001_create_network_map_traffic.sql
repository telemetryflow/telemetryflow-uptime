-- Network Map ClickHouse Migration
-- Creates table for high-volume time-series traffic metrics

CREATE TABLE IF NOT EXISTS network_map_traffic (
    id UUID DEFAULT generateUUIDv4(),
    node_id UUID NOT NULL,
    node_name String NOT NULL,
    node_type String NOT NULL,
    cpu_usage Nullable(Float32),
    memory_usage Nullable(Float32),
    disk_usage Nullable(Float32),
    network_in Nullable(Float64),
    network_out Nullable(Float64),
    active_connections Nullable(UInt32),
    request_rate Nullable(Float32),
    error_rate Nullable(Float32),
    timestamp DateTime64(3) NOT NULL,
    organization_id UUID NOT NULL,
    workspace_id Nullable(UUID),
    cluster Nullable(String),
    namespace Nullable(String),
    metadata String DEFAULT '{}',
    created_at DateTime64(3) DEFAULT now64(3)
)
ENGINE = MergeTree()
PARTITION BY toYYYYMM(timestamp)
ORDER BY (organization_id, node_id, timestamp)
TTL timestamp + INTERVAL 90 DAY
SETTINGS index_granularity = 8192;

-- Create materialized view for hourly aggregates
CREATE MATERIALIZED VIEW IF NOT EXISTS network_map_traffic_hourly
ENGINE = SummingMergeTree()
PARTITION BY toYYYYMM(hour)
ORDER BY (organization_id, node_id, hour)
AS SELECT
    organization_id,
    node_id,
    node_name,
    node_type,
    toStartOfHour(timestamp) as hour,
    avg(cpu_usage) as avg_cpu_usage,
    avg(memory_usage) as avg_memory_usage,
    avg(disk_usage) as avg_disk_usage,
    avg(network_in) as avg_network_in,
    avg(network_out) as avg_network_out,
    avg(active_connections) as avg_active_connections,
    avg(request_rate) as avg_request_rate,
    avg(error_rate) as avg_error_rate,
    max(cpu_usage) as max_cpu_usage,
    max(memory_usage) as max_memory_usage,
    max(network_in) as max_network_in,
    max(network_out) as max_network_out,
    count() as sample_count
FROM network_map_traffic
GROUP BY organization_id, node_id, node_name, node_type, hour;

-- Create materialized view for daily aggregates
CREATE MATERIALIZED VIEW IF NOT EXISTS network_map_traffic_daily
ENGINE = SummingMergeTree()
PARTITION BY toYYYYMM(day)
ORDER BY (organization_id, node_id, day)
AS SELECT
    organization_id,
    node_id,
    node_name,
    node_type,
    toDate(timestamp) as day,
    avg(cpu_usage) as avg_cpu_usage,
    avg(memory_usage) as avg_memory_usage,
    avg(disk_usage) as avg_disk_usage,
    avg(network_in) as avg_network_in,
    avg(network_out) as avg_network_out,
    avg(active_connections) as avg_active_connections,
    avg(request_rate) as avg_request_rate,
    avg(error_rate) as avg_error_rate,
    max(cpu_usage) as max_cpu_usage,
    max(memory_usage) as max_memory_usage,
    max(network_in) as max_network_in,
    max(network_out) as max_network_out,
    count() as sample_count
FROM network_map_traffic
GROUP BY organization_id, node_id, node_name, node_type, day;

-- Create table for connection metrics
CREATE TABLE IF NOT EXISTS network_map_connection_metrics (
    id UUID DEFAULT generateUUIDv4(),
    connection_id UUID NOT NULL,
    source_node_id UUID NOT NULL,
    target_node_id UUID NOT NULL,
    connection_type String NOT NULL,
    bandwidth Float64,
    latency Float32,
    packet_loss Float32,
    bytes_sent Float64,
    bytes_received Float64,
    packets_sent UInt64,
    packets_received UInt64,
    timestamp DateTime64(3) NOT NULL,
    organization_id UUID NOT NULL,
    created_at DateTime64(3) DEFAULT now64(3)
)
ENGINE = MergeTree()
PARTITION BY toYYYYMM(timestamp)
ORDER BY (organization_id, connection_id, timestamp)
TTL timestamp + INTERVAL 90 DAY
SETTINGS index_granularity = 8192;
