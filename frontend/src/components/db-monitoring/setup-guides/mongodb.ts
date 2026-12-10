import type { GuideBuilder } from "./types";

export const buildMongodbGuide: GuideBuilder = ({ instance, dbTypeLabel }) => {
  const host = instance.host;
  const port = instance.port || 27017;
  const dbName = instance.databaseName || "telemetryflow_monitor";
  const isAtlas = instance.provider === "mongodb-atlas" || instance.type === "mongodb-atlas";

  return {
    intro: `To enable QAN on ${dbTypeLabel}, TelemetryFlow reads the database profiler (\`system.profile\` collection) with agent type \`qan-mongodb-profiler\`. The profiler must be enabled at level 1 (slow operations) on every database you want QAN for.${isAtlas ? " Atlas requires tier M10 or higher to expose the profiler." : ""}`,
    steps: [
      {
        title: "Connect as admin",
        description:
          "Connect to your MongoDB instance or cluster using an admin account.",
        snippets: [
          {
            label: "Mongo Shell",
            language: "bash",
            code: isAtlas
              ? `mongosh "mongodb+srv://${host}/" --username admin`
              : `mongosh "mongodb://${host}:${port}" --username root`,
          },
        ],
      },
      {
        title: "Create monitoring user",
        description:
          "Create a user with clusterMonitor role for metrics + QAN data collection.",
        snippets: [
          {
            label: "Mongo Shell",
            language: "javascript",
            code: `use admin

db.createUser({
  user: "tfo_monitor",
  pwd: "<STRONG_PASSWORD>",
  roles: [
    { role: "clusterMonitor", db: "admin" },
    { role: "read", db: "admin" },
    { role: "read", db: "config" },
    { role: "read", db: "local" }
  ]
})

// For QAN, also grant read on each monitored database:
use ${dbName}
db.createUser({
  user: "tfo_monitor",
  pwd: "<STRONG_PASSWORD>",
  roles: [
    { role: "read", db: "${dbName}" }
  ]
})`,
          },
        ],
      },
      {
        title: "Enable Profiler for QAN",
        description:
          "Set the database profiler level to capture operations for QAN analysis.",
        warning:
          "Level 1 (slow ops only) is recommended for production. Level 0 (off) disables QAN. Level 2 (all ops) has performance impact.",
        snippets: [
          {
            label: "Mongo Shell",
            language: "javascript",
            code: `// Set profiler level per database
// Level 0 = off, Level 1 = slow ops only, Level 2 = all ops
use ${dbName}
db.setProfilingLevel(1, { slowms: 100 })  // Log queries slower than 100ms

// For full QAN capture (higher overhead):
// db.setProfilingLevel(2)

// Verify
db.getProfilingStatus()

// Check profile data exists
db.system.profile.find().limit(5).toArray()`,
          },
          ...(isAtlas
            ? [
                {
                  label: "Atlas UI",
                  language: "text",
                  code: `# Enable the profiler from Atlas:
# Database -> Tools -> Profiler -> Enable
# Profiler data is written to system.profile in each database.
# Atlas M0/M2/M5 tiers do NOT expose the profiler; M10+ required.`,
                },
              ]
            : []),
        ],
      },
      {
        title: "Wire the instance in the agent",
        description: `Use \`mongodb+srv://\` for Atlas; plain \`mongodb://\` for self-hosted.`,
        snippets: [
          {
            label: "tfo-agent.yaml",
            language: "yaml",
            code: `mongodb_community:
  enabled: true
  interval: 10s
  profile_interval: 60s         # QAN pull cadence
  collstats_interval: 300s
  discover_databases: true
  instances:
    - name: "${instance.name || "mongo-primary"}"
      uri: "${isAtlas ? `mongodb+srv://${host}` : `mongodb://${host}:${port}`}"
      username: "tfo_monitor"
      password: "\${MONGO_PASSWORD}"
      tags:
        env: "production"
        role: "primary"`,
          },
        ],
      },
      {
        title: "Verify QAN Data Collection",
        description:
          "Confirm the monitoring user can read profile data.",
        snippets: [
          {
            label: "Verification",
            language: "javascript",
            code: `// Connect as monitoring user
// mongosh "mongodb://${host}:${port}" --username tfo_monitor --password '<STRONG_PASSWORD>'

use ${dbName}
db.system.profile.find().limit(5)
db.serverStatus().opcounters`,
          },
        ],
      },
    ],
  };
};
