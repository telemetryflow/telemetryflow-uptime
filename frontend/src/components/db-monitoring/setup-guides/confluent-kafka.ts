import type { GuideBuilder } from "./types";

export const buildConfluentKafkaGuide: GuideBuilder = ({ instance }) => {
  const host = instance.host;
  const version = instance.version || "7.6.0";

  return {
    intro: `Confluent Platform bundles Apache Kafka with Schema Registry, Kafka Connect, ksqlDB, and Confluent Control Center. The agent scrapes the JMX Prometheus exporter on each broker plus the component HTTP/REST endpoints, and emits metrics under \`queue.confluent_kafka.*\`. For Confluent Cloud, the agent falls back to the Confluent Metrics API since JMX is not exposed.`,
    steps: [
      {
        title: "Install Confluent Platform",
        description: `Use the \`confluent\` CLI to start a local dev bundle, or deploy the Confluent Platform packages on each broker host. Detected broker version: ${version}.`,
        snippets: [
          {
            label: "Confluent CLI",
            language: "bash",
            code: `# Install the Confluent CLI
curl -sL --http1.1 https://cnfl.io/cli | sh -s -- latest
export PATH=$PWD/bin:$PATH

# Log in (Confluent Cloud)
confluent login

# Start a local Confluent Platform stack (Kafka + Schema Registry + Connect + ksqlDB + Control Center)
confluent local services start

# Or start individual services:
confluent local services schema-registry start
confluent local services connect start
confluent local services ksql-server start
confluent local services control-center start`,
          },
          {
            label: "Production (package install)",
            language: "bash",
            code: `# RHEL / CentOS — Confluent Platform ${version}
sudo rpm --import https://packages.confluent.io/rpm/archive.key
sudo tee /etc/yum.repos.d/confluent.repo >/dev/null <<'EOF'
[Confluent.dist]
name=Confluent platform (dist)
baseurl=https://packages.confluent.io/rpm/${version.split(".").slice(0, 2).join(".")}/7
gpgcheck=1
gpgkey=https://packages.confluent.io/rpm/archive.key
enabled=1
EOF
sudo yum install -y confluent-platform-${version}

# Debian / Ubuntu — equivalent APT repo: https://packages.confluent.io/deb`,
          },
        ],
      },
      {
        title: "Deploy the JMX Prometheus exporter",
        description: `Run the exporter as a sidecar on every Confluent broker. It exposes a \`/metrics\` endpoint that the agent scrapes.`,
        snippets: [
          {
            label: "docker-compose.yml (sidecar)",
            language: "yaml",
            code: `services:
  kafka-1:
    image: confluentinc/cp-kafka:${version}
    environment:
      KAFKA_JMX_PORT: 9999
    ports:
      - "9092:9092"
      - "9999:9999"

  kafka-jmx-exporter-1:
    image: bitnami/jmx-exporter:latest
    command: ["jmx_exporter", "5556", "/etc/jmx-exporter/kafka.yml"]
    volumes:
      - ./jmx-exporter/kafka.yml:/etc/jmx-exporter/kafka.yml:ro
    ports:
      - "9404:5556"
    depends_on: [kafka-1]`,
          },
          {
            label: "Verify exporter endpoint",
            language: "bash",
            code: `curl -s http://${host}:9404/metrics | head -20`,
          },
        ],
      },
      {
        title: "Register Avro schemas in Schema Registry",
        description: `Schema Registry enforces Avro/Protobuf/JSON Schema compatibility for topic payloads. Register the subject schemas the agent will use to decode samples.`,
        snippets: [
          {
            label: "Register subject (REST)",
            language: "bash",
            code: `# Schema Registry listens on :8081 by default
SCHEMA_URL="http://${host}:8081"

# Register an Avro subject
curl -s -X POST -H "Content-Type: application/vnd.schemaregistry.v1+json" \\
  --data '{"schema": "\\"string\\""}' \\
  "$SCHEMA_URL/subjects/telemetry-events-value/versions"

# List subjects
curl -s "$SCHEMA_URL/subjects" | jq

# Check compatibility
curl -s -X POST -H "Content-Type: application/vnd.schemaregistry.v1+json" \\
  --data '{"schema": "\\"string\\""}' \\
  "$SCHEMA_URL/compatibility/subjects/telemetry-events-value/versions/latest"`,
          },
          {
            label: "Confluent CLI",
            language: "bash",
            code: `confluent schema-registry subject create telemetry-events-value \\
  --schema-file avro-schema.json \\
  --schema-type AVRO

confluent schema-registry subject list`,
          },
        ],
      },
      {
        title: "Deploy a Kafka Connect connector",
        description: `Kafka Connect runs source/sink connectors without custom producers. The JDBC source connector is the most common starting point.`,
        snippets: [
          {
            label: "Create JDBC source connector",
            language: "bash",
            code: `# Connect REST API listens on :8083 by default
CONNECT_URL="http://${host}:8083"

curl -s -X POST -H "Content-Type: application/json" \\
  --data '{
    "name": "postgres-source-orders",
    "config": {
      "connector.class": "io.confluent.connect.jdbc.JdbcSourceConnector",
      "connection.url": "jdbc:postgresql://db.internal:5432/shop",
      "connection.user": "connect",
      "connection.password": "\${DB_PASSWORD}",
      "table.whitelist": "orders,customers",
      "mode": "incrementing",
      "incrementing.column.name": "id",
      "topic.prefix": "connect-"
    }
  }' \\
  "$CONNECT_URL/connectors"

# Verify connector status
curl -s "$CONNECT_URL/connectors/postgres-source-orders/status" | jq`,
          },
          {
            label: "Confluent CLI",
            language: "bash",
            code: `confluent connect create --config jdbc-source-orders.json
confluent connect status postgres-source-orders`,
          },
        ],
      },
      {
        title: "Create a ksqlDB stream",
        description: `ksqlDB exposes a SQL interface over Kafka topics. Create a stream the agent can use for derived materialized views.`,
        snippets: [
          {
            label: "ksqlDB CLI",
            language: "bash",
            code: `# ksqlDB server listens on :8088 by default
ksql http://${host}:8088

-- Inside the ksql prompt:
CREATE STREAM telemetry_events (
  source VARCHAR,
  value DOUBLE,
  ts BIGINT
) WITH (
  KAFKA_TOPIC='telemetry-events',
  VALUE_FORMAT='AVRO'
);

CREATE TABLE error_rate_by_source AS
  SELECT source,
         AS_VALUE(COUNT(*)) AS total,
         AS_VALUE(SUM(CASE WHEN value > 100 THEN 1 ELSE 0 END)) AS errors
  FROM telemetry_events
  WINDOW TUMBLING (SIZE 5 MINUTES)
  GROUP BY source
  EMIT CHANGES;`,
          },
          {
            label: "REST alternative",
            language: "bash",
            code: `curl -s -X POST "http://${host}:8088/ksql" \\
  -H "Content-Type: application/vnd.ksql.v1+json" \\
  --data '{"ksql":"SHOW STREAMS;"}' | jq`,
          },
        ],
      },
      {
        title: "Optional: Confluent Control Center",
        description: `Control Center is the bundled UI for cluster, topic, connector, and ksqlDB management. Browse to it on port \`9021\` once running. It is not required for metric collection but is convenient for inspection.`,
        snippets: [
          {
            label: "Browser",
            language: "text",
            code: `Open: http://${host}:9021

# Default login is defined in your control-center.properties:
# confluent.controlcenter.streams.security.protocol=SSL
# confluent.controlcenter.access.control.allow.origin=*
# authentication.method=BASIC
# authentication.realm=c3
# authentication.role=Administrators`,
          },
        ],
      },
      {
        title: "Optional: Confluent Cloud Metrics API",
        description: `For Confluent Cloud clusters (no JMX access), use the Metrics API instead of the JMX exporter.`,
        snippets: [
          {
            label: "Confluent Cloud CLI",
            language: "bash",
            code: `confluent login

# Create an API key for the Metrics API (resource=cloud)
confluent api-key create --resource cloud

# Note the cluster ID (lkc-xxxxxxx)
confluent kafka cluster list`,
          },
          {
            label: "Verify Metrics API",
            language: "bash",
            code: `curl -s -u "\${CONFLUENT_API_KEY}:\${CONFLUENT_API_SECRET}" \\
  --header 'Content-Type: application/json' \\
  --data '{
    "aggregations": [
      { "metric": "io.confluent.kafka/server/received_bytes",
        "aggregations": [{"type": "SUM"}],
        "group_by": ["topic", "kafka_cluster"] }
    ],
    "filter": { "field": "kafka_cluster", "op": "EQ", "value": "lkc-xxxxxxxx" },
    "granularity": "PT1M",
    "intervals": ["PT1H"]
  }' \\
  "https://api.telemetry.confluent.cloud/v1/metrics/cloud/query" | jq`,
          },
        ],
      },
      {
        title: "Wire the instance in the agent",
        description: `List one instance per broker. All brokers in the same cluster should share the same \`cluster\` tag. Use the \`metrics_url\` block for Confluent Cloud and \`exporter_url\` for self-hosted JMX exporter.`,
        snippets: [
          {
            label: "tfo-agent.yaml (self-hosted)",
            language: "yaml",
            code: `confluent_kafka:
  enabled: true
  scrape_interval: 15s
  tags:
    tier: "queueing"
  instances:
    - name: "${instance.name || "confluent-broker-1"}"
      exporter_url: "http://${host}:9404/metrics"
      cluster: "prod-cluster"
      schema_registry_url: "http://${host}:8081"
      connect_url: "http://${host}:8083"
      ksqldb_url: "http://${host}:8088"
      control_center_url: "http://${host}:9021"
      tags:
        broker: "1"
        platform: "confluent-${version}"`,
          },
          {
            label: "tfo-agent.yaml (Confluent Cloud)",
            language: "yaml",
            code: `confluent_kafka:
  enabled: true
  query_interval: 30s
  tags:
    tier: "queueing"
  instances:
    - name: "${instance.name || "confluent-cloud-prod"}"
      metrics_url: "https://api.telemetry.confluent.cloud/v1/metrics/cloud/query"
      api_key: "\${CONFLUENT_API_KEY}"
      api_secret: "\${CONFLUENT_API_SECRET}"
      cluster: "lkc-xxxxxxxx"           # Confluent Cloud cluster ID
      tags:
        provider: "confluent-cloud"`,
          },
        ],
      },
    ],
  };
};
