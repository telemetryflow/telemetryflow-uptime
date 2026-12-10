import { CreateAnomalyDetectionTables1723000000001 } from "./1723000000001-CreateAnomalyDetectionTables";
import { AddNotificationChannelIds1723000000002 } from "./1723000000002-AddNotificationChannelIds";
import { SeedAIIntelligencePermissions1723000000099 } from "./1723000000099-SeedAIIntelligencePermissions";

export const AIIntelligencePostgresMigrations = [
  CreateAnomalyDetectionTables1723000000001,
  AddNotificationChannelIds1723000000002,
  SeedAIIntelligencePermissions1723000000099,
];
