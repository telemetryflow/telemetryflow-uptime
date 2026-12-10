import type { GuideBuilder } from "./types";

export const buildRedisPubSubGuide: GuideBuilder = ({ instance }) => {
  const host = instance.host;
  const port = instance.port || 6379;

  return {
    intro: `Redis Pub/Sub monitoring reuses the Redis INFO command and additionally samples \`PUBSUB CHANNELS\`, \`PUBSUB NUMSUB\`, and \`PUBSUB NUMPAT\` to report subscriber counts, dead channels, and message throughput under \`pubsub.redis.*\`.`,
    steps: [
      {
        title: "Grant PUBSUB commands to the monitoring user",
        description: `Extend the Redis ACL with the pubsub commands. The base cache user (see Redis setup) needs three additional command grants.`,
        snippets: [
          {
            label: "Redis CLI",
            language: "bash",
            code: `redis-cli -h ${host} -p ${port} -a '<admin-password>'

# Add pubsub read commands to the existing tfo_monitor user
ACL SETUSER tfo_monitor on >'<STRONG_PASSWORD>' ~* \\
  +info +auth +ping +client +select +config|get \\
  +pubsub|channels +pubsub|numsub +pubsub|numpat +publish

ACL SAVE`,
          },
        ],
      },
      {
        title: "Verify the PUBSUB commands",
        description: `Confirm the monitoring user can list channels and subscriber counts.`,
        snippets: [
          {
            label: "Bash",
            language: "bash",
            code: `redis-cli -h ${host} -p ${port} --user tfo_monitor -a '<STRONG_PASSWORD>' PUBSUB CHANNELS
redis-cli -h ${host} -p ${port} --user tfo_monitor -a '<STRONG_PASSWORD>' PUBSUB NUMSUB orders.events
redis-cli -h ${host} -p ${port} --user tfo_monitor -a '<STRONG_PASSWORD>' PUBSUB NUMPAT`,
          },
        ],
      },
      {
        title: "Wire the instance in the agent",
        description: `Use the \`pubsub.redis\` collector block so metrics are emitted under the \`pubsub.redis.*\` prefix (distinct from \`db.redis.*\` cache metrics).`,
        snippets: [
          {
            label: "tfo-agent.yaml",
            language: "yaml",
            code: `pubsub:
  redis_pubsub:
    enabled: true
    stats_interval: 15s
    tags:
      tier: "messaging"
    instances:
      - name: "${instance.name || "redis-pubsub"}"
        host: "${host}"
        port: ${port}
        password: "\${REDIS_PASSWORD}"
        db: 0
        # Sample up to N channels per pull (default 100)
        max_channels: 100
        tags:
          role: "primary"`,
          },
        ],
      },
    ],
  };
};
