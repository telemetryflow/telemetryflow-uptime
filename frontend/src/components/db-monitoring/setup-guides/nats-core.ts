import type { GuideBuilder } from "./types";

export const buildNatsCoreGuide: GuideBuilder = ({ instance }) => {
  const host = instance.host;
  const port = instance.port || 8222;

  return {
    intro: `NATS Core monitoring reads the built-in HTTP monitoring API (\`/varz\`, \`/connz\`, \`/routez\`, \`/subsz\`). No authentication changes are required beyond what the monitoring port itself enforces. Metrics are emitted under \`messaging.nats.core.*\`.`,
    steps: [
      {
        title: "Enable the monitoring port",
        description: `Every NATS server in the cluster must expose an HTTP monitoring port. Configure it in the server config file.`,
        snippets: [
          {
            label: "nats-server.conf",
            language: "text",
            code: `# /etc/nats/nats-server.conf
http_port: ${port}
http_user: "tfo_monitor"           # optional basic auth
http_password: "<STRONG_PASSWORD>"  # optional basic auth
# https_port: 8223                  # enable for HTTPS
# tls {
#   cert_file: "/etc/nats/server.crt"
#   key_file:  "/etc/nats/server.key"
#   ca_file:   "/etc/nats/ca.crt"
# }

# Reload:
# nats-server --signal reload`,
          },
        ],
      },
      {
        title: "Verify the monitoring endpoints",
        description: `Each endpoint returns JSON for a different aspect of the server.`,
        snippets: [
          {
            label: "Bash",
            language: "bash",
            code: `curl -s -u tfo_monitor:<STRONG_PASSWORD> http://${host}:${port}/varz   | jq '{server_id, connections, in_msgs, out_msgs}'
curl -s -u tfo_monitor:<STRONG_PASSWORD> http://${host}:${port}/connz   | jq '.num_connections'
curl -s -u tfo_monitor:<STRONG_PASSWORD> http://${host}:${port}/subsz   | jq '.num_subscriptions'
curl -s -u tfo_monitor:<STRONG_PASSWORD> http://${host}:${port}/routez  | jq '.num_routes'`,
          },
        ],
      },
      {
        title: "Wire the instance in the agent",
        description: `List one instance per NATS server in the cluster. Set \`collect_jetstream: false\` on this block; JetStream has its own dedicated collector.`,
        snippets: [
          {
            label: "tfo-agent.yaml",
            language: "yaml",
            code: `nats:
  core:
    enabled: true
    stats_interval: 15s
    tags:
      tier: "messaging"
    instances:
      - name: "${instance.name || "nats-primary"}"
        url: "http://${host}:${port}"
        username: "\${NATS_USER}"        # optional basic auth
        password: "\${NATS_PASSWORD}"
        # tls_skip_verify: false
        collect_jetstream: false
        tags:
          role: "primary"`,
          },
        ],
      },
    ],
  };
};
