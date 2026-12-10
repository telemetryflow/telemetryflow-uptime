import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * AI Observability — experiments + experiment runs.
 *
 * An experiment validates a change (prompt, model, params) against a dataset
 * and a baseline. Each experiment run captures the configuration executed
 * (provider/model/prompt version) plus aggregate scoring vs the baseline.
 */
export class CreateAiObsExperimentsTables1725200000030
  implements MigrationInterface
{
  name = "CreateAiObsExperimentsTables1725200000030";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS aiobs_experiments (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        organization_id UUID NOT NULL,
        workspace_id UUID,
        tenant_id UUID,
        dataset_id UUID,
        name VARCHAR(255) NOT NULL,
        description TEXT,
        hypothesis TEXT,
        baseline_run_id UUID,
        status VARCHAR(50) NOT NULL DEFAULT 'draft',
        config JSONB NOT NULL DEFAULT '{}',
        created_by UUID,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        deleted_at TIMESTAMPTZ,
        CONSTRAINT fk_aiobs_experiments_dataset
          FOREIGN KEY (dataset_id) REFERENCES aiobs_datasets(id) ON DELETE SET NULL
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_aiobs_experiments_org ON aiobs_experiments(organization_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_aiobs_experiments_dataset ON aiobs_experiments(dataset_id)`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS aiobs_experiment_runs (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        experiment_id UUID NOT NULL,
        organization_id UUID NOT NULL,
        name VARCHAR(255),
        provider_type VARCHAR(100),
        model_id VARCHAR(255),
        prompt_version VARCHAR(100),
        params JSONB NOT NULL DEFAULT '{}',
        is_baseline BOOLEAN NOT NULL DEFAULT FALSE,
        status VARCHAR(50) NOT NULL DEFAULT 'pending',
        total_examples INTEGER NOT NULL DEFAULT 0,
        mean_score NUMERIC(10,4),
        pass_rate NUMERIC(6,4),
        total_tokens BIGINT NOT NULL DEFAULT 0,
        cost_estimate NUMERIC(14,6) NOT NULL DEFAULT 0,
        metrics JSONB NOT NULL DEFAULT '{}',
        started_at TIMESTAMPTZ,
        finished_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        deleted_at TIMESTAMPTZ,
        CONSTRAINT fk_aiobs_experiment_runs_experiment
          FOREIGN KEY (experiment_id) REFERENCES aiobs_experiments(id) ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_aiobs_experiment_runs_experiment ON aiobs_experiment_runs(experiment_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_aiobs_experiment_runs_org ON aiobs_experiment_runs(organization_id)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS aiobs_experiment_runs`);
    await queryRunner.query(`DROP TABLE IF EXISTS aiobs_experiments`);
  }
}
