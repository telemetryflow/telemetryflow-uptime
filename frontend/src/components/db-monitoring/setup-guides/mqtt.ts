import type { GuideBuilder } from "./types";

export const buildMqttGuide: GuideBuilder = ({ instance }) => {
  const host = instance.host;
  const port = instance.port || 1883;
  const wsPort = instance.port || 9001;

  return {
    intro: `MQTT monitoring samples \`$SYS/broker/...\` topics from the broker's own system topic tree. The agent subscribes briefly, collects the readings, then unsubscribes. Metrics are emitted under \`pubsub.mqtt.*\`. The setup below targets EMQX and Mosquitto (the two most common open-source brokers); other MQTT 3.1.1/5 brokers that expose \`$SYS\` are also supported.`,
    steps: [
      {
        title: "Enable the $SYS topic tree",
        description: `Mosquitto and EMQX publish broker metrics under \`$SYS/...\` by default. Verify the update interval is short enough for QAN-like visibility.`,
        snippets: [
          {
            label: "mosquitto.conf",
            language: "text",
            code: `# /etc/mosquitto/mosquitto.conf
sys_interval 10
max_keepalive 3600
max_connections -1

# Reload:
# systemctl restart mosquitto`,
          },
          {
            label: "EMQX (dashboard / etc/emqx/emqx.conf)",
            language: "text",
            code: `# Enable $SYS messages (on by default; interval in ms)
sys_topics {
  interval_ms = 10000
}

# Or via dashboard: Modules -> Enable "Sys Topics"`,
          },
        ],
      },
      {
        title: "Create a monitoring user",
        description: `Grant a dedicated user read access to \`$SYS/#\` and the application topics you want to inspect.`,
        snippets: [
          {
            label: "mosquitto password file",
            language: "bash",
            code: `# Create a password entry
mosquitto_passwd -c /etc/mosquitto/passwd tfo_monitor
# (prompt for password)

# Allow the user to subscribe to $SYS and all topics
cat >> /etc/mosquitto/acl <<EOF
user tfo_monitor
topic read $SYS/#
topic read #
EOF

systemctl restart mosquitto`,
          },
          {
            label: "EMQX",
            language: "text",
            code: `# Dashboard -> Access Control -> Users -> Add
# Username: tfo_monitor
# Password: <STRONG_PASSWORD>

# Dashboard -> Access Control -> ACL -> Add rule:
# {allow, {user, "tfo_monitor"}, subscribe, ["$SYS/#", "#"]}.`,
          },
        ],
      },
      {
        title: "Verify $SYS topics",
        description: `Use any MQTT client to subscribe to \`$SYS/broker/...\` and confirm messages arrive.`,
        snippets: [
          {
            label: "mosquitto_sub",
            language: "bash",
            code: `mosquitto_sub -h ${host} -p ${port} -u tfo_monitor -P '<STRONG_PASSWORD>' \\
  -t '$SYS/broker/#' -v -W 10 | head -40`,
          },
        ],
      },
      {
        title: "Wire the instance in the agent",
        description: `Native MQTT (TCP) is preferred; fall back to MQTT-over-WebSocket if your broker only exposes 9001 (EMQX default).`,
        snippets: [
          {
            label: "tfo-agent.yaml",
            language: "yaml",
            code: `pubsub:
  mqtt:
    enabled: true
    stats_interval: 15s
    tags:
      tier: "messaging"
    instances:
      - name: "${instance.name || "mqtt-broker"}"
        broker_url: "mqtt://${host}:${port}"           # native MQTT
        # broker_url: "ws://${host}:${wsPort}/mqtt"    # MQTT over WebSocket
        username: "\${MQTT_USER}"
        password: "\${MQTT_PASSWORD}"
        client_id: "tfo-agent-${instance.name || "01"}"
        # Sample only selected topics to reduce subscribe load:
        # topic_filter: "^orders/.*|^events/.*"
        tags:
          role: "primary"`,
          },
        ],
      },
    ],
  };
};
