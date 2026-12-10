/**
 * Cardinality Module PostgreSQL Migrations Index
 *
 * Exports all Cardinality PostgreSQL migrations in execution order.
 * Timestamp range: 1727000000001 - 1727999999999
 *
 * NOTE: named-array export (`CardinalityMigrations`) is REQUIRED for the
 * migration runner's tryRequire discovery — a bare `export *` is not found.
 */

import { MigrationInterface } from 'typeorm';
import { CreateObsCatalogTablesTable1727000000001 } from './1727000000001-CreateObsCatalogTablesTable';
import { CreateObsCatalogColumnsTable1727000000002 } from './1727000000002-CreateObsCatalogColumnsTable';
import { CreateAgentDimensionPoliciesTable1727000000003 } from './1727000000003-CreateAgentDimensionPoliciesTable';
import { CreateCardinalityBudgetsTable1727000000004 } from './1727000000004-CreateCardinalityBudgetsTable';
import { CreateCardinalityChangesTable1727000000005 } from './1727000000005-CreateCardinalityChangesTable';

export const CardinalityMigrations: (new () => MigrationInterface)[] = [
  CreateObsCatalogTablesTable1727000000001,
  CreateObsCatalogColumnsTable1727000000002,
  CreateAgentDimensionPoliciesTable1727000000003,
  CreateCardinalityBudgetsTable1727000000004,
  CreateCardinalityChangesTable1727000000005,
];

export { CreateObsCatalogTablesTable1727000000001 };
export { CreateObsCatalogColumnsTable1727000000002 };
export { CreateAgentDimensionPoliciesTable1727000000003 };
export { CreateCardinalityBudgetsTable1727000000004 };
export { CreateCardinalityChangesTable1727000000005 };
