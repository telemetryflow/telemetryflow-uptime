import type { GraphDefinition } from './types';

import { DBM_MONGODB_COMMUNITY_INSTANCE_GRAPHS } from './db-mongodb-community/instance-summary';
import { DBM_MONGODB_COMMUNITY_ACTIVE_OPS_GRAPHS } from './db-mongodb-community/active-operations';
import { DBM_MONGODB_COMMUNITY_WIREDTIGER_GRAPHS } from './db-mongodb-community/wiredtiger';
import { DBM_MONGODB_COMMUNITY_REPLICA_SET_GRAPHS } from './db-mongodb-community/replica-set';
import { DBM_MONGODB_COMMUNITY_OPLOG_GRAPHS } from './db-mongodb-community/oplog';
import { DBM_MONGODB_COMMUNITY_COLLECTIONS_GRAPHS } from './db-mongodb-community/collections';
import { DBM_MONGODB_COMMUNITY_QUERY_ANALYTICS_GRAPHS } from './db-mongodb-community/query-analytics';
import { DBM_MONGODB_COMMUNITY_SHARDING_GRAPHS } from './db-mongodb-community/sharding';

/**
 * Graph Registry — MONGODB COMMUNITY
 *
 * Aggregated from per-section files under ./db-mongodb-community/*.
 * Order preserved identical to the original single-array definition.
 */
export const DBM_MONGODB_COMMUNITY_GRAPHS: GraphDefinition[] = [
  ...DBM_MONGODB_COMMUNITY_INSTANCE_GRAPHS,
  ...DBM_MONGODB_COMMUNITY_ACTIVE_OPS_GRAPHS,
  ...DBM_MONGODB_COMMUNITY_WIREDTIGER_GRAPHS,
  ...DBM_MONGODB_COMMUNITY_REPLICA_SET_GRAPHS,
  ...DBM_MONGODB_COMMUNITY_OPLOG_GRAPHS,
  ...DBM_MONGODB_COMMUNITY_COLLECTIONS_GRAPHS,
  ...DBM_MONGODB_COMMUNITY_QUERY_ANALYTICS_GRAPHS,
  ...DBM_MONGODB_COMMUNITY_SHARDING_GRAPHS,
];
