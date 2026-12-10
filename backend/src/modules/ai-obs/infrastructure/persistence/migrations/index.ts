/**
 * AI Observability Module — PostgreSQL Migrations Index
 *
 * Timestamp range: 1725200000000 - 1725299999999 (block 1725*).
 * Exports a NAMED array (`AiObsMigrations`) for the PostgreSQL migration runner.
 */

import { MigrationInterface } from "typeorm";

import { CreateAiObsDatasetsTables1725200000010 } from "./postgres/1725200000010-CreateAiObsDatasetsTables";
import { CreateAiObsEvaluationsTables1725200000020 } from "./postgres/1725200000020-CreateAiObsEvaluationsTables";
import { CreateAiObsExperimentsTables1725200000030 } from "./postgres/1725200000030-CreateAiObsExperimentsTables";
import { CreateAiObsAnnotationsTable1725200000040 } from "./postgres/1725200000040-CreateAiObsAnnotationsTable";
import { CreateAiObsRegisteredAgentsTable1725200000050 } from "./postgres/1725200000050-CreateAiObsRegisteredAgentsTable";

export const AiObsMigrations: (new () => MigrationInterface)[] = [
  CreateAiObsDatasetsTables1725200000010,
  CreateAiObsEvaluationsTables1725200000020,
  CreateAiObsExperimentsTables1725200000030,
  CreateAiObsAnnotationsTable1725200000040,
  CreateAiObsRegisteredAgentsTable1725200000050,
];

export {
  CreateAiObsDatasetsTables1725200000010,
  CreateAiObsEvaluationsTables1725200000020,
  CreateAiObsExperimentsTables1725200000030,
  CreateAiObsAnnotationsTable1725200000040,
  CreateAiObsRegisteredAgentsTable1725200000050,
};
