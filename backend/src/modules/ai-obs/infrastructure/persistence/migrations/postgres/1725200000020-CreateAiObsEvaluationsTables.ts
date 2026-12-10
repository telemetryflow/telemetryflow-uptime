import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * AI Observability — evaluations + eval results.
 *
 * An evaluation defines an evaluator (code-based or LLM-as-a-Judge) applied to
 * a dataset. Each run of an evaluation produces an aggregate result row
 * (pass rate, mean score); per-example scores stream into ClickHouse
 * (`llm_eval_scores`).
 */
export class CreateAiObsEvaluationsTables1725200000020
  implements MigrationInterface
{
  name = "CreateAiObsEvaluationsTables1725200000020";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS aiobs_evaluations (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        organization_id UUID NOT NULL,
        workspace_id UUID,
        tenant_id UUID,
        dataset_id UUID,
        name VARCHAR(255) NOT NULL,
        evaluator_type VARCHAR(50) NOT NULL DEFAULT 'llm_judge',
        evaluator_name VARCHAR(255) NOT NULL,
        config JSONB NOT NULL DEFAULT '{}',
        judge_prompt TEXT,
        status VARCHAR(50) NOT NULL DEFAULT 'active',
        created_by UUID,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        deleted_at TIMESTAMPTZ,
        CONSTRAINT fk_aiobs_evaluations_dataset
          FOREIGN KEY (dataset_id) REFERENCES aiobs_datasets(id) ON DELETE SET NULL
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_aiobs_evaluations_org ON aiobs_evaluations(organization_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_aiobs_evaluations_dataset ON aiobs_evaluations(dataset_id)`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS aiobs_eval_results (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        evaluation_id UUID NOT NULL,
        organization_id UUID NOT NULL,
        run_label VARCHAR(255),
        total_examples INTEGER NOT NULL DEFAULT 0,
        passed_count INTEGER NOT NULL DEFAULT 0,
        failed_count INTEGER NOT NULL DEFAULT 0,
        pass_rate NUMERIC(6,4) NOT NULL DEFAULT 0,
        mean_score NUMERIC(10,4),
        status VARCHAR(50) NOT NULL DEFAULT 'completed',
        summary JSONB NOT NULL DEFAULT '{}',
        started_at TIMESTAMPTZ,
        finished_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        deleted_at TIMESTAMPTZ,
        CONSTRAINT fk_aiobs_eval_results_evaluation
          FOREIGN KEY (evaluation_id) REFERENCES aiobs_evaluations(id) ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_aiobs_eval_results_evaluation ON aiobs_eval_results(evaluation_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_aiobs_eval_results_org ON aiobs_eval_results(organization_id)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS aiobs_eval_results`);
    await queryRunner.query(`DROP TABLE IF EXISTS aiobs_evaluations`);
  }
}
