import type { GuideBuilder } from "./types";

export const buildNatsJetStreamGuide: GuideBuilder = ({ instance }) => {
  const host = instance.host;
  const port = instance.port || 8222;

  return {
    intro: `NATS JetStream monitoring uses the same HTTP monitoring API as NATS Core but focuses on the \`/jsz\` endpoint, which reports stream health, consumer lag, ack/nack rates, and storage utilization. Metrics are emitted under \`messaging.nats.jetstream.*\`. Enable JetStream on the server first.`,
    steps: [
      {
        title: "Enable JetStream on the server",
        description: `JetStream must be enabled in the NATS server config and the storage directory must be writable.`,
        snippets: [
          {
            label: "nats-server.conf",
            language: "text",
            code: `# /etc/nats/nats-server.conf
jetstream {
  store_dir: "/var/lib/nats/jetstream"
  max_memory_store: 1GB
  max_file_store: 100GB
  domain: "production"
}

# HTTP monitoring port (shared with core NATS)
http_port: ${port}

# Reload:
# nats-server --signal reload`,
          },
          {
            label: "Verify JetStream is enabled",
            language: "bash",
            code: `nats --server nats://${host}:4222 stream ls
# Or via the monitoring API:
curl -s http://${host}:${port}/jsz?config=true | jq '.meta.domain, .data.streams'`,
          },
        ],
      },
      {
        title: "Create a monitoring account (recommended)",
        description: `For multi-tenant NATS deployments, scope the monitoring user with a dedicated account that can list streams and consumers but not publish.`,
        snippets: [
          {
            label: "nats-account.conf (operator mode)",
            language: "text",
            code: `accounts {
  TFO_MONITOR {
    users: [
      { user: "tfo_monitor", password: "<STRONG_PASSWORD>" }
    ]
    # Allow subscriptions on monitor subjects; JetStream management API
    # is gated by the system account, so grant read-only JS API permissions.
    permissions = {
      subscribe = {
        allow = [">"]
      }
    }
    jetstream = "disabled"   # do not let the monitor create streams
  }
}`,
          },
        ],
      },
      {
        title: "Verify the /jsz endpoint",
        description: `Confirm the monitoring user can read JetStream stats with consumer-level detail.`,
        snippets: [
          {
            label: "Bash",
            language: "bash",
            code: `# Cluster-wide overview
curl -s http://${host}:${port}/jsz | jq '.account_count, .stream_count'

# Per-stream detail (consumers included)
curl -s "http://${host}:${port}/jsz?streams=true&consumers=true&account=true" \\
  | jq '.accounts[] | .streams[] | {name, messages, bytes, consumer_count}'`,
          },
        ],
      },
      {
        title: "Wire the instance in the agent",
        description: `Enable \`collect_jetstream: true\`. The agent still scrapes \`/varz\` for core metrics; this flag toggles the heavier \`/jsz?consumers=true\` poll for JetStream stats.`,
        snippets: [
          {
            label: "tfo-agent.yaml",
            language: "yaml",
            code: `nats:
  jetstream:
    enabled: true
    stats_interval: 30s           # /jsz poll is heavier; 30s is a safer default
    tags:
      tier: "messaging"
    instances:
      - name: "${instance.name || "nats-js-primary"}"
        url: "http://${host}:${port}"
        username: "\${NATS_USER}"
        password: "\${NATS_PASSWORD}"
        # tls_skip_verify: false
        collect_jetstream: true
        # Limit consumer detail (1 = full detail, 0 = counts only)
        jsz_consumers: 1
        tags:
          role: "primary"`,
          },
        ],
      },
    ],
  };
};
