import type { GuideBuilder } from "./types";

export const buildKafkaGuide: GuideBuilder = ({ instance }) => {
  const host = instance.host;

  return {
    intro: `Apache Kafka is monitored by scraping a JMX Prometheus exporter HTTP endpoint (the standard sidecar deployment). The agent does not connect to Kafka directly. Metric names are normalized to \`queue.kafka.*\` with cluster/instance labels.`,
    steps: [
      {
        title: "Deploy the JMX Prometheus exporter",
        description: `Run the exporter as a sidecar on every Kafka broker. It exposes a \`/metrics\` endpoint that the agent scrapes.`,
        snippets: [
          {
            label: "docker-compose.yml (sidecar)",
            language: "yaml",
            code: `services:
  kafka-1:
    image: confluentinc/cp-kafka:7.6.0
    environment:
      KAFKA_JMX_PORT: 9999
      # ... your Kafka config ...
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
            label: "kafka.yml (exporter config)",
            language: "yaml",
            code: `# /etc/jmx-exporter/kafka.yml
hostPort: kafka-1:9999
lowercaseOutputName: true
lowercaseOutputLabelNames: true
ssl: false
rules:
  - pattern: 'kafka.server<type=(.+), name=(.+)><>Value'
    name: kafka_server_$1_$2
    type: gauge
  - pattern: 'kafka.cluster<type=(.+), name=(.+)><>Value'
    name: kafka_cluster_$1_$2
    type: gauge`,
          },
        ],
      },
      {
        title: "Verify the exporter endpoint",
        description: `Confirm the exporter returns metrics on \`/metrics\`.`,
        snippets: [
          {
            label: "Bash",
            language: "bash",
            code: `curl -s http://${host}:9404/metrics | head -20`,
          },
        ],
      },
      {
        title: "Wire the instance in the agent",
        description: `List one instance per broker. All brokers in the same Kafka cluster should share the same \`cluster\` tag.`,
        snippets: [
          {
            label: "tfo-agent.yaml",
            language: "yaml",
            code: `kafka:
  enabled: true
  scrape_interval: 15s
  tags:
    tier: "queueing"
  instances:
    - name: "${instance.name || "kafka-broker-1"}"
      exporter_url: "http://${host}:9404/metrics"
      cluster: "prod-cluster"
      # username: "\${JMX_USER}"        # optional basic auth
      # password: "\${JMX_PASSWORD}"
      # tls_skip_verify: false
      tags:
        broker: "1"`,
          },
        ],
      },
    ],
  };
};
