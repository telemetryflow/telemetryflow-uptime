/**
 * Graph Registry — AWS DynamoDB (DBM)
 * 42 graph definitions (DBM11301–DBM11342)
 *
 * Aggregated from per-section files under ./db-aws-dynamodb/*.
 * Order preserved identical to the original single-array definition.
 */

import type { GraphDefinition } from "./types";

import { DBM_AWS_DYNAMODB_CAPACITY_THROUGHPUT_GRAPHS } from "./db-aws-dynamodb/capacity-throughput";
import { DBM_AWS_DYNAMODB_PERFORMANCE_LATENCY_GRAPHS } from "./db-aws-dynamodb/performance-latency";
import { DBM_AWS_DYNAMODB_ACCOUNT_TABLE_GRAPHS } from "./db-aws-dynamodb/account-table";
import { DBM_AWS_DYNAMODB_STREAMS_DAX_GLOBAL_GRAPHS } from "./db-aws-dynamodb/streams-dax-global";

export const DBM_AWS_DYNAMODB_GRAPHS: GraphDefinition[] = [
  ...DBM_AWS_DYNAMODB_CAPACITY_THROUGHPUT_GRAPHS,
  ...DBM_AWS_DYNAMODB_PERFORMANCE_LATENCY_GRAPHS,
  ...DBM_AWS_DYNAMODB_ACCOUNT_TABLE_GRAPHS,
  ...DBM_AWS_DYNAMODB_STREAMS_DAX_GLOBAL_GRAPHS,
];
