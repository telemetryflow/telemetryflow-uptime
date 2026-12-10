import type { GuideBuilder } from "./types";

export const buildSqlite3Guide: GuideBuilder = ({ instance }) => {
  const filePath = instance.host || "/path/to/database.db";

  return {
    intro: `SQLite is a file-based database with no server-side authentication. TelemetryFlow connects directly to the database file. No QAN setup is required — query statistics are limited to what SQLite exposes via \`sqlite_stat\` tables. The platform reports page cache efficiency, WAL checkpoints, lock contention, and slow query latency from the embedded instrumentation.`,
    steps: [
      {
        title: "Ensure file accessibility",
        description:
          "Make sure the TelemetryFlow platform can read the SQLite database file on disk.",
        snippets: [
          {
            label: "File permissions",
            language: "bash",
            code: `# Ensure the platform process can read the file
chmod 644 ${filePath}

# Verify
ls -la ${filePath}`,
          },
        ],
      },
      {
        title: "Enable sqlite_stat (optional)",
        description:
          "Run ANALYZE to populate sqlite_stat1 for query planning insights.",
        snippets: [
          {
            label: "SQL",
            language: "sql",
            code: `ANALYZE;
SELECT * FROM sqlite_stat1 LIMIT 10;`,
          },
        ],
      },
      {
        title: "Enable WAL mode (recommended)",
        description: `WAL (Write-Ahead Logging) mode gives the agent access to checkpoint statistics and concurrent reader metrics that the SQLite QAN panel renders.`,
        snippets: [
          {
            label: "SQL",
            language: "sql",
            code: `PRAGMA journal_mode = WAL;
PRAGMA wal_autocheckpoint = 1000;     -- pages
PRAGMA cache_size = -20000;            -- 20MB cache

-- Verify
PRAGMA journal_mode;
PRAGMA wal_checkpoint;`,
          },
        ],
      },
    ],
  };
};
