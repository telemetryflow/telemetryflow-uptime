import type { GuideBuilder } from "./types";

export const buildRedisGuide: GuideBuilder = ({ instance }) => {
  const host = instance.host;
  const port = instance.port || 6379;

  return {
    intro: `Redis cache monitoring uses the INFO command over the RESP protocol. No QAN source exists for Redis; instead the agent surfaces hit/miss ratios, memory usage, eviction policies, connected clients, and (optionally) commandstats. Tag the instance with \`tier: cache\` so the platform renders it under the Cache Monitoring module page.`,
    steps: [
      {
        title: "Create the monitoring user (ACL)",
        description: `Redis 6+ uses ACLs. Create a dedicated user restricted to read-only commands. For Redis <6, share the requirepass password instead.`,
        snippets: [
          {
            label: "Redis CLI",
            language: "bash",
            code: `redis-cli -h ${host} -p ${port} -a '<admin-password>'

# Create a restricted user (Redis 6+ ACL)
ACL SETUSER tfo_monitor on >'<STRONG_PASSWORD>' ~* \\
  +info +auth +ping +client +select +config|get +cluster|info +cluster|nodes

# Verify
ACL GETUSER tfo_monitor

# Save the ACL to redis.conf
ACL SAVE`,
          },
          {
            label: "Redis <6 (requirepass only)",
            language: "bash",
            code: `# Older Redis without ACLs uses a single shared password.
# In redis.conf:
# requirepass <STRONG_PASSWORD>
# Use the same password for the monitoring user.

redis-cli -h ${host} -p ${port} -a '<STRONG_PASSWORD>' INFO server`,
          },
        ],
      },
      {
        title: "Enable optional commandstats",
        description: `Commandstats are needed for per-command latency breakdowns. They are cheap but disabled by default.`,
        snippets: [
          {
            label: "redis.conf",
            language: "text",
            code: `# Enable per-command statistics collection
latency-monitor-threshold 100     # ms; logs events slower than this
slowlog-log-slower-than 10000     # microseconds (10ms)
slowlog-max-len 128

# Reload config without restart:
# redis-cli -a '<password>' CONFIG SET latency-monitor-threshold 100
# redis-cli -a '<password>' CONFIG SET slowlog-log-slower-than 10000`,
          },
        ],
      },
      {
        title: "Wire the instance in the agent",
        description: `Use \`collect_command_stats: true\` if you enabled the slowlog/commandstats settings above.`,
        snippets: [
          {
            label: "tfo-agent.yaml",
            language: "yaml",
            code: `redis:
  enabled: true
  info_interval: 15s
  tags:
    tier: "cache"
  instances:
    - name: "${instance.name || "redis-primary"}"
      host: "${host}"
      port: ${port}
      password: "\${REDIS_PASSWORD}"
      db: 0
      collect_command_stats: true
      # TLS (Redis 6+ with rediss://)
      # tls_enabled: true
      # tls_skip_verify: false
      tags:
        role: "primary"`,
          },
        ],
      },
      {
        title: "Verify metrics collection",
        description: `Confirm the agent can run INFO and parse the response.`,
        snippets: [
          {
            label: "Verification",
            language: "bash",
            code: `# Run as the monitoring user
redis-cli -h ${host} -p ${port} --user tfo_monitor -a '<STRONG_PASSWORD>' INFO server | head -20
redis-cli -h ${host} -p ${port} --user tfo_monitor -a '<STRONG_PASSWORD>' INFO stats | head -30
redis-cli -h ${host} -p ${port} --user tfo_monitor -a '<STRONG_PASSWORD>' INFO memory | head -20`,
          },
        ],
      },
    ],
  };
};
