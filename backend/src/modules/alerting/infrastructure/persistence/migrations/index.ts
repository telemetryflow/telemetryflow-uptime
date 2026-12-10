import { MigrationInterface } from "typeorm";
import { CreateAlertingTables1710000000001 } from "./1710000000001-CreateAlertingTables";
import { AddTfqlToAlertRules1710000000010 } from "./1710000000010-AddTfqlToAlertRules";
import { AddIsDefaultToNotificationChannels1710000000011 } from "./1710000000011-AddIsDefaultToNotificationChannels";
import { ExtendAlertRulesQueryTarget1710000000012 } from "./1710000000012-ExtendAlertRulesQueryTarget";
import { AddComprehensiveAlertMetadata1710000000013 } from "./1710000000013-AddComprehensiveAlertMetadata";
import { AddAlertSnapshotMetadata1710000000014 } from "./1710000000014-AddAlertSnapshotMetadata";
import { AddAlertInstanceValueHistory1710000000015 } from "./1710000000015-AddAlertInstanceValueHistory";
import { AlignAlertRulesSourceType1710000000016 } from "./1710000000016-AlignAlertRulesSourceType";
import { CreateRcaAnalysesTable1710000000020 } from "./1710000000020-CreateRcaAnalysesTable";
import { CreatePostmortemsTable1710000000021 } from "./1710000000021-CreatePostmortemsTable";

export const AlertingMigrations: (new () => MigrationInterface)[] = [
  CreateAlertingTables1710000000001,
  AddTfqlToAlertRules1710000000010,
  AddIsDefaultToNotificationChannels1710000000011,
  ExtendAlertRulesQueryTarget1710000000012,
  AddComprehensiveAlertMetadata1710000000013,
  AddAlertSnapshotMetadata1710000000014,
  AddAlertInstanceValueHistory1710000000015,
  AlignAlertRulesSourceType1710000000016,
  CreateRcaAnalysesTable1710000000020,
  CreatePostmortemsTable1710000000021,
];

export {
  CreateAlertingTables1710000000001,
  AddTfqlToAlertRules1710000000010,
  AddIsDefaultToNotificationChannels1710000000011,
  ExtendAlertRulesQueryTarget1710000000012,
  AddComprehensiveAlertMetadata1710000000013,
  AddAlertSnapshotMetadata1710000000014,
  AddAlertInstanceValueHistory1710000000015,
  AlignAlertRulesSourceType1710000000016,
  CreateRcaAnalysesTable1710000000020,
  CreatePostmortemsTable1710000000021,
};
