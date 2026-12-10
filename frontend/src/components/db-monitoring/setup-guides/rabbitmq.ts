import type { GuideBuilder } from "./types";

export const buildRabbitMqGuide: GuideBuilder = ({ instance }) => {
  const host = instance.host;
  const port = instance.port || 15672;

  return {
    intro: `RabbitMQ is monitored via the Management HTTP API (\`/api/overview\`, \`/api/nodes\`, \`/api/queues\`). The Management Plugin must be enabled on the broker. The agent emits metrics under \`queue.rabbitmq.*\`.`,
    steps: [
      {
        title: "Enable the Management Plugin",
        description: `The HTTP management API ships as a plugin; enable it on every RabbitMQ node.`,
        snippets: [
          {
            label: "Bash",
            language: "bash",
            code: `# On the RabbitMQ host
rabbitmq-plugins enable rabbitmq_management

# Restart RabbitMQ if required by your version
# systemctl restart rabbitmq-server

# Verify the HTTP API responds on port ${port}
curl -u guest:guest http://${host}:${port}/api/overview`,
          },
        ],
      },
      {
        title: "Create a monitoring user",
        description: `Create a user with the \`monitoring\` tag (read-only access to the management API).`,
        warning: `Do not reuse the \`guest\` user in production — it is restricted to localhost by default and has full admin rights.`,
        snippets: [
          {
            label: "Bash",
            language: "bash",
            code: `# Create the user and tag it as 'monitoring' (read-only)
rabbitmqctl add_user tfo_monitor '<STRONG_PASSWORD>'
rabbitmqctl set_user_tags tfo_monitor monitoring
rabbitmqctl set_permissions -p / tfo_monitor "^$" "^$" "^$"

# The 'monitoring' tag grants read-only access to /api/* endpoints.
# For per-vhost queue visibility, also grant explicit read:
# rabbitmqctl set_permissions -p myvhost tfo_monitor ".*" ".*" ".*"`,
          },
        ],
      },
      {
        title: "Wire the instance in the agent",
        description: `Set \`vhost: ""\` to scrape all vhosts. Use \`queue_filter\` to limit the queue list with a regex.`,
        snippets: [
          {
            label: "tfo-agent.yaml",
            language: "yaml",
            code: `rabbitmq:
  enabled: true
  overview_interval: 15s
  queue_interval: 30s
  node_interval: 30s
  tags:
    tier: "queueing"
  instances:
    - name: "${instance.name || "rabbitmq-primary"}"
      url: "http://${host}:${port}"
      username: "\${RABBITMQ_USER}"
      password: "\${RABBITMQ_PASSWORD}"
      vhost: ""                     # empty = all vhosts
      # queue_filter: "^orders\\\\."   # regex; empty = all queues
      # tls_enabled: false
      # tls_skip_verify: false
      tags:
        role: "primary"`,
          },
        ],
      },
      {
        title: "Verify metrics collection",
        description: `Confirm the monitoring user can read the management API.`,
        snippets: [
          {
            label: "Bash",
            language: "bash",
            code: `curl -u tfo_monitor:'<STRONG_PASSWORD>' http://${host}:${port}/api/overview | jq .object_totals
curl -u tfo_monitor:'<STRONG_PASSWORD>' http://${host}:${port}/api/nodes | jq '.[] | {name, running, mem_used}'
curl -u tfo_monitor:'<STRONG_PASSWORD>' "http://${host}:${port}/api/queues" | jq length`,
          },
        ],
      },
    ],
  };
};
