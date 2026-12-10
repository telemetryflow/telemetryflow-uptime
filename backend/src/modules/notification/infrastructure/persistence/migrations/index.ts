import { MigrationInterface } from "typeorm";
import { CreateNotificationTables1707000000001 } from "./1707000000001-CreateNotificationTables";
import { AddNotificationLogFingerprint1707000000010 } from "./1707000000010-AddNotificationLogFingerprint";
import { AddNotificationTemplateCatalog1707000000011 } from "./1707000000011-AddNotificationTemplateCatalog";
import { SeedNotificationTemplateCatalog1707000000012 } from "./1707000000012-SeedNotificationTemplateCatalog";

export const NotificationMigrations: (new () => MigrationInterface)[] = [
  CreateNotificationTables1707000000001,
  AddNotificationLogFingerprint1707000000010,
  AddNotificationTemplateCatalog1707000000011,
  SeedNotificationTemplateCatalog1707000000012,
];

export {
  CreateNotificationTables1707000000001,
  AddNotificationLogFingerprint1707000000010,
  AddNotificationTemplateCatalog1707000000011,
  SeedNotificationTemplateCatalog1707000000012,
};
