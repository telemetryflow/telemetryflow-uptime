import { MssqlInstanceSeed } from "./mssql-instances.seeds";
import { MssqlAlertRuleSeed } from "./mssql-alert-rules.seed";

export const DbMssqlSeeds = [
  MssqlInstanceSeed,
  MssqlAlertRuleSeed,
];

export { MssqlInstanceSeed, MssqlAlertRuleSeed };
