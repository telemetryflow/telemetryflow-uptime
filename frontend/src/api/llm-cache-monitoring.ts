/**
 * LLM Mock Data — Cache Monitoring (Redis, Memcache, Valkey)
 * Comprehensive Q&A pairs for AI Assistant context-aware responses.
 */

export const CACHE_REDIS_MOCK_DATA = [
  {
    question: "Why is Redis memory usage growing continuously?",
    answer: `Memory grew from 1.8GB to 2.4GB over the last 6 hours (+33%). The \`time-eviction\` policy is \`noeviction\`, meaning Redis will NOT evict keys when maxmemory is reached — it returns OOM errors instead. Top contributors: \`session:*\` keys (1.2M keys, 850MB), \`cache:product:*\` (450K keys, 520MB). The session keys have TTL but the product cache keys have NO expiration set. Fragmentation ratio is 1.12 (healthy). Recommend: (1) Add TTL to cache:product:* keys, (2) Switch to \`allkeys-lru\` policy, (3) Run \`MEMORY USAGE\` on top keys to identify bigkeys.`,
  },
  {
    question: "What's causing the spike in Redis evicted keys?",
    answer: `Evictions spiked from 5/min to 450/min starting at 14:32 UTC. This correlates with a marketing campaign launch that increased session creation rate by 4x. The \`allkeys-lru\` eviction policy is actively evicting least-recently-used keys. Hit rate dropped from 99.5% to 96.8% as useful cache entries are being evicted. Consider: (1) Increase maxmemory from 4GB to 6GB, (2) Review if all cached data has appropriate TTL, (3) Check if the marketing campaign traffic is expected to be permanent.`,
  },
  {
    question: "Show me the slow operations analytics for Redis",
    answer: `Top 5 slow operations in the last hour:\n1. \`SORT leaderboard BY score_* GET # STORE temp_sorted\` — 128ms avg (P99: 450ms, 2 occurrences)\n2. \`HGETALL product_catalog:full\` — 234ms avg (P99: 512ms, 1 occurrence)\n3. \`KEYS session:*\` — 45ms avg (P99: 120ms, 15 occurrences)\n4. \`SMEMBERS user_permissions:admin\` — 89ms avg (P99: 200ms, 3 occurrences)\n5. \`LRANGE notification_queue 0 -1\` — 67ms avg (P99: 150ms, 8 occurrences)\n\nCritical: \`KEYS\` and \`SORT\` are blocking commands that freeze the entire Redis instance. Replace \`KEYS\` with \`SCAN\`, and use \`SORT ... LIMIT\` for pagination.`,
  },
  {
    question: "Is Redis cluster healthy? Show topology",
    answer: `Cluster state: \`ok\`. 6 nodes (3 masters + 3 replicas), 16384 slots fully assigned (0 pfail, 0 fail). Slot distribution is balanced: master-1 (5461 slots), master-2 (5462 slots), master-3 (5461 slots). All 3 replicas are connected with 0-2ms replication lag. No split-brain detected. Last failover: none in last 30 days.`,
  },
];

export const CACHE_REDIS_CONVERSATION_TITLES = [
  "Redis Memory Analysis",
  "Eviction Pattern Investigation",
  "Slow Operations Analytics",
  "Cluster Health Check",
  "Hit Rate Optimization",
];

export const CACHE_MEMCACHE_MOCK_DATA = [
  {
    question: "Why is Memcache hit rate dropping?",
    answer: `Hit rate dropped from 97.8% to 93.2% over the last 4 hours. Eviction rate increased from 5/min to 180/min. The cache is at 94% capacity (1.88GB of 2GB). With LRU eviction, frequently accessed items are being evicted due to high churn rate. Slab statistics show slab class 5 (1KB items) has the highest eviction rate (85% of all evictions). Recommend: (1) Increase maxbytes from 2GB to 4GB, (2) Review cache key TTLs — many have no expiration, (3) Consider slab reassignment with slab_reassign and slab_automove.`,
  },
  {
    question: "Show me Memcache connection statistics",
    answer: `Current connections: 250 (max: 1024, 24% utilized). Total connections since start: 45.2M. Connection churn rate: 15/sec (normal for web-facing cache). No connection errors or timeouts detected. Curr items: 850,000 across 12 slab classes. Bytes written/sec: 120MB, Bytes read/sec: 85MB. The server is healthy with no resource pressure.`,
  },
];

export const CACHE_MEMCACHE_CONVERSATION_TITLES = [
  "Hit Rate Investigation",
  "Connection Analysis",
  "Slab Distribution",
  "Eviction Optimization",
];

export const CACHE_VALKEY_MOCK_DATA = [
  {
    question: "How is Valkey performing compared to Redis?",
    answer: `Valkey 8.0 is performing well with 99.3% hit rate and 11,200 ops/sec. Memory usage is 51.2% (2.1GB of 4GB). Fragmentation ratio is 1.02 (excellent — near-zero wasted memory). 3 Valkey modules active: JSON, Search, and TimeSeries. No slow operations detected. The RESP3 protocol is active, reducing round-trip overhead by ~15% compared to RESP2. No compatibility issues with Redis-clients detected.`,
  },
  {
    question: "Show Valkey cluster slot distribution",
    answer: `Cluster is operating in standalone mode (not clustered). For standalone: single node with 450,000 total keys across 16 logical databases. DB 0 (sessions): 320,000 keys. DB 1 (cache): 85,000 keys. DB 2 (pubsub): 45 active channels. All modules (JSON, Search, TimeSeries) are healthy and operational.`,
  },
];

export const CACHE_VALKEY_CONVERSATION_TITLES = [
  "Valkey Performance Analysis",
  "Module Health Check",
  "Cluster Status",
  "Memory Optimization",
];
