import type { GuideBuilder } from "./types";

export const buildMemcacheGuide: GuideBuilder = ({ instance }) => {
  const host = instance.host;
  const port = instance.port || 11211;

  return {
    intro: `Memcached has no authentication or query-level instrumentation. The agent polls the \`stats\` and \`stats slabs\` commands over TCP and emits metrics under the Cache Monitoring > Memcache module page. No QAN source exists; the platform reports cache efficiency, memory utilization, eviction rates, and per-slab item distribution.`,
    steps: [
      {
        title: "Verify network access",
        description: `Confirm the agent host can reach the Memcached TCP port. By default Memcached has no authentication; rely on network-level isolation (firewall / VPC).`,
        snippets: [
          {
            label: "Bash",
            language: "bash",
            code: `# Verify connectivity from the agent host
nc -zv ${host} ${port}

# Run a manual stats command
echo "stats" | nc -q 1 ${host} ${port} | head -20`,
          },
        ],
      },
      {
        title: "Enable SASL (optional, recommended for shared networks)",
        description: `Memcached 1.4+ supports SASL authentication when compiled with \`--enable-sasl\`. Without SASL, restrict access at the firewall.`,
        snippets: [
          {
            label: "memcached.conf",
            language: "text",
            code: `# /etc/sasl2/memcached.conf
mech_list: PLAIN
log_level: 5
sasldb_path: /etc/sasl2/memcached.sasldb

# Start memcached with -S to require SASL:
# memcached -d -m 1024 -u memcache -l 0.0.0.0 -p ${port} -S

# Add a user:
# saslpasswd2 -a memcached -c tfo_monitor
# (password is stored in /etc/sasl2/memcached.sasldb)`,
          },
        ],
      },
      {
        title: "Enable slab stats collection",
        description: `Per-slab item counts help detect hot slabs and uneven memory distribution.`,
        snippets: [
          {
            label: "Bash",
            language: "bash",
            code: `# Verify stats slabs returns data
echo "stats slabs" | nc -q 1 ${host} ${port} | head -10
echo "stats items" | nc -q 1 ${host} ${port} | head -10`,
          },
        ],
      },
      {
        title: "Wire the instance in the agent",
        description: `Set \`collect_slab_stats: true\` to populate per-slab metrics.`,
        snippets: [
          {
            label: "tfo-agent.yaml",
            language: "yaml",
            code: `memcache:
  enabled: true
  stats_interval: 15s
  tags:
    tier: "cache"
  instances:
    - name: "${instance.name || "memcache-1"}"
      host: "${host}"
      port: ${port}
      timeout: 5s
      collect_slab_stats: true
      # SASL credentials (optional)
      # username: "tfo_monitor"
      # password: "\${MEMCACHE_PASSWORD}"
      tags:
        role: "shared"`,
          },
        ],
      },
    ],
  };
};
