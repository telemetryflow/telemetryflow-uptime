import { MigrationInterface } from "typeorm";
import { CreateSubscriptionTables1718000000001 } from "./1718000000001-CreateSubscriptionTables";

export const SubscriptionMigrations: (new () => MigrationInterface)[] = [
  CreateSubscriptionTables1718000000001,
];

export { CreateSubscriptionTables1718000000001 };
