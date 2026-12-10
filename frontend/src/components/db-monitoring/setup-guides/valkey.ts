import type { GuideBuilder } from "./types";

export const buildValkeyGuide: GuideBuilder = ({ instance }) => {
  const host = instance.host;
  const port = instance.port || 6379;
  const version = instance.version || "8.0.0";

  return {
    intro: `Valkey is the Linux Foundation fork of Redis 7.2.4+ (open source, BSD-3-Clause). It speaks the same RESP protocol, exposes the same INFO command surface, and reuses the Redis ACL system — so the collector follows the same INFO-based path with metrics emitted under \`db.valkey.*\`. Valkey 8.0+ adds asynchronous replication deletion, multi-threaded ACL parsing, and expanded module support (JSON, Search, TimeSeries) maintained by the community. Tag the instance with \`tier: cache\` so the platform renders it under the Cache Monitoring > Valkey module page.`,
    steps: [
      {
        title: "Install or upgrade Valkey",
        description: `Valkey ships as \`valkey-server\` and \`valkey-cli\` (drop-in replacements for \`redis-server\` / \`redis-cli\`). Version ${version} is the currently detected release.`,
        snippets: [
          {
            label: "Linux (package)",
            language: "bash",
            code: `# Debian / Ubuntu (Valkey APT repo)
curl -fsSL https://packages.valkey.io/gpg | sudo gpg --dearmor -o /usr/share/keyrings/valkey-archive-keyring.gpg
echo "deb [signed-by=/usr/share/keyrings/valkey-archive-keyring.gpg] https://packages.valkey.io/debian $(lsb_release -cs) main" \\
  | sudo tee /etc/apt/sources.list.d/valkey.list
sudo apt-get update && sudo apt-get install -y valkey valkey-tools

# RHEL / Fedora (Valkey YUM repo)
sudo dnf install -y https://packages.valkey.io/valkey-rpm.rpm
sudo dnf install -y valkey valkey-devel

# Verify
valkey-server --version
valkey-cli --version`,
          },
          {
            label: "Docker",
            language: "bash",
            code: `docker run -d --name valkey \\
  -p ${port}:6379 \\
  -v valkey-data:/data \\
  valkey/valkey:${version} \\
  valkey-server --appendonly yes`,
          },
        ],
      },
      {
        title: "Create the monitoring user (ACL)",
        description: `Valkey 7.2+ supports the same ACL commands as Redis 6+. Create a dedicated user restricted to read-only commands.`,
        snippets: [
          {
            label: "Valkey CLI",
            language: "bash",
            code: `valkey-cli -h ${host} -p ${port} -a '<admin-password>'

# Create a restricted user (Valkey 7.2+ ACL, identical syntax to Redis 6+)
ACL SETUSER tfo_monitor on >'<STRONG_PASSWORD>' ~* \\
  +info +auth +ping +client +select +config|get +cluster|info +cluster|nodes

# Verify
ACL GETUSER tfo_monitor

# Persist the ACL to valkey.conf
ACL SAVE`,
          },
          {
            label: "Valkey <7.2 (requirepass only)",
            language: "bash",
            code: `# Older Valkey builds without ACLs use a single shared password.
# In valkey.conf:
# requirepass <STRONG_PASSWORD>
# Use the same password for the monitoring user.

valkey-cli -h ${host} -p ${port} -a '<STRONG_PASSWORD>' INFO server`,
          },
        ],
      },
      {
        title: "Enable optional commandstats and modules",
        description: `Commandstats are needed for per-command latency breakdowns. Valkey 8.0+ ships improved module loading; community modules (JSON, Search, TimeSeries) are loadable via the \`--loadmodule\` directive.`,
        snippets: [
          {
            label: "valkey.conf",
            language: "text",
            code: `# Per-command statistics collection
latency-monitor-threshold 100     # ms; logs events slower than this
slowlog-log-slower-than 10000     # microseconds (10ms)
slowlog-max-len 128

# Optional community-maintained modules (Valkey 8.0+)
# loadmodule /usr/lib/valkey/valkeyjson.so
# loadmodule /usr/lib/valkey/valkeysearch.so
# loadmodule /usr/lib/valkey/valkeytimeseries.so

# Reload config without restart:
# valkey-cli -a '<password>' CONFIG SET latency-monitor-threshold 100
# valkey-cli -a '<password>' CONFIG SET slowlog-log-slower-than 10000`,
          },
          {
            label: "Verify loaded modules",
            language: "bash",
            code: `valkey-cli -h ${host} -p ${port} --user tfo_monitor -a '<STRONG_PASSWORD>' MODULE LIST`,
          },
        ],
      },
      {
        title: "Wire the instance in the agent",
        description: `Use the dedicated \`valkey\` collector block so metrics are emitted under the \`db.valkey.*\` prefix. Set \`collect_command_stats: true\` if you enabled the slowlog/commandstats settings above.`,
        snippets: [
          {
            label: "tfo-agent.yaml",
            language: "yaml",
            code: `valkey:
  enabled: true
  info_interval: 15s
  tags:
    tier: "cache"
  instances:
    - name: "${instance.name || "valkey-primary"}"
      host: "${host}"
      port: ${port}
      password: "\${VALKEY_PASSWORD}"
      db: 0
      collect_command_stats: true
      collect_modules: true
      # TLS (Valkey 7.2+ with valkeys://)
      # tls_enabled: true
      # tls_skip_verify: false
      tags:
        role: "primary"
        version: "${version}"`,
          },
        ],
      },
      {
        title: "Verify metrics collection",
        description: `INFO output should match Redis format (Valkey forks Redis' protocol). Confirm the agent can run INFO and parse the response.`,
        snippets: [
          {
            label: "Verification",
            language: "bash",
            code: `# Run as the monitoring user
valkey-cli -h ${host} -p ${port} --user tfo_monitor -a '<STRONG_PASSWORD>' INFO server | head -20
valkey-cli -h ${host} -p ${port} --user tfo_monitor -a '<STRONG_PASSWORD>' INFO stats | head -30
valkey-cli -h ${host} -p ${port} --user tfo_monitor -a '<STRONG_PASSWORD>' INFO memory | head -20`,
          },
        ],
      },
    ],
  };
};
