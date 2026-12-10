-- Network Map Connection Metrics ClickHouse Migration
-- Creates materialized views for connection-level aggregation

-- Create materialized view for hourly aggregates
CREATE MATERIALIZED VIEW IF NOT EXISTS network_map_connection_metrics_hourly
ENGINE = SummingMergeTree()
PARTITION BY toYYYYMM(hour)
ORDER BY (organization_id, connection_id, hour)
AS SELECT
    organization_id,
    connection_id,
    source_node_id,
    target_node_id,
    connection_type,
    toStartOfHour(timestamp) as hour,
    avg(bandwidth) as avg_bandwidth,
    avg(latency) as avg_latency,
    avg(packet_loss) as avg_packet_loss,
    sum(bytes_sent) as total_bytes_sent,
    sum(bytes_received) as total_bytes_received,
    sum(packets_sent) as total_packets_sent,
    sum(packets_received) as total_packets_received,
    max(latency) as max_latency,
    max(packet_loss) as max_packet_loss,
    count() as sample_count
FROM network_map_connection_metrics
GROUP BY organization_id, connection_id, source_node_id, target_node_id, connection_type, hour;

-- Create materialized view for daily aggregates
CREATE MATERIALIZED VIEW IF NOT EXISTS network_map_connection_metrics_daily
ENGINE = SummingMergeTree()
PARTITION BY toYYYYMM(day)
ORDER BY (organization_id, connection_id, day)
AS SELECT
    organization_id,
    connection_id,
    source_node_id,
    target_node_id,
    connection_type,
    toDate(timestamp) as day,
    avg(bandwidth) as avg_bandwidth,
    avg(latency) as avg_latency,
    avg(packet_loss) as avg_packet_loss,
    sum(bytes_sent) as total_bytes_sent,
    sum(bytes_received) as total_bytes_received,
    sum(packets_sent) as total_packets_sent,
    sum(packets_received) as total_packets_received,
    max(latency) as max_latency,
    max(packet_loss) as max_packet_loss,
    count() as sample_count
FROM network_map_connection_metrics
GROUP BY organization_id, connection_id, source_node_id, target_node_id, connection_type, day;
