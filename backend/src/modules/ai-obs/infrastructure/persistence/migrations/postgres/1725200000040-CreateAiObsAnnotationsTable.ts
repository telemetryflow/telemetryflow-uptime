import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * AI Observability — human annotations.
 *
 * Human ground-truth labels attached to a trace/span or a dataset example
 * (the annotation queue). Used to measure judge-vs-human agreement and to
 * curate failing examples.
 */
export class CreateAiObsAnnotationsTable1725200000040
  implements MigrationInterface
{
  name = "CreateAiObsAnnotationsTable1725200000040";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS aiobs_annotations (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        organization_id UUID NOT NULL,
        workspace_id UUID,
        tenant_id UUID,
        target_type VARCHAR(50) NOT NULL DEFAULT 'trace',
        trace_id VARCHAR(255),
        span_id VARCHAR(255),
        example_id UUID,
        evaluation_id UUID,
        label VARCHAR(255),
        score NUMERIC(10,4),
        passed BOOLEAN,
        note TEXT,
        annotated_by UUID,
        status VARCHAR(50) NOT NULL DEFAULT 'open',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        deleted_at TIMESTAMPTZ
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_aiobs_annotations_org ON aiobs_annotations(organization_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_aiobs_annotations_trace ON aiobs_annotations(trace_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_aiobs_annotations_evaluation ON aiobs_annotations(evaluation_id)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS aiobs_annotations`);
  }
}
