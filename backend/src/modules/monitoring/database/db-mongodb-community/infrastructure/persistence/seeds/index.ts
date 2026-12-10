/**
 * DB MongoDB Community Monitoring -- PostgreSQL Seeds Index
 */

import {
  MongodbCommunityInstanceSeed,
  MongodbCommunityReplicaSetSeed,
} from "./mongodb-community.seeds";
import { MongodbCommunityAlertRuleSeed } from "./mongodb-community-alert-rules.seed";

export const DbMongodbCommunitySeeds = [
  MongodbCommunityInstanceSeed,
  MongodbCommunityReplicaSetSeed,
  MongodbCommunityAlertRuleSeed,
];

export {
  MongodbCommunityInstanceSeed,
  MongodbCommunityReplicaSetSeed,
  MongodbCommunityAlertRuleSeed,
};
