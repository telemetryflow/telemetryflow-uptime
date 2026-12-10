import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * AI Observability — datasets + dataset examples.
 *
 * A dataset is a versioned collection of examples (often sampled from traces)
 * used as input to eval runs and experiments. Examples carry the input, an
 * optional expected/reference output, and free-form metadata.
 */
export class CreateAiObsDatasetsTables1725200000010
  implements MigrationInterface
{
  name = "CreateAiObsDatasetsTables1725200000010";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS aiobs_datasets (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        organization_id UUID NOT NULL,
        workspace_id UUID,
        tenant_id UUID,
        name VARCHAR(255) NOT NULL,
        slug VARCHAR(255) NOT NULL,
        description TEXT,
        version INTEGER NOT NULL DEFAULT 1,
        source VARCHAR(50) NOT NULL DEFAULT 'manual',
        example_count INTEGER NOT NULL DEFAULT 0,
        metadata JSONB NOT NULL DEFAULT '{}',
        created_by UUID,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        deleted_at TIMESTAMPTZ,
        CONSTRAINT uq_aiobs_datasets_org_slug UNIQUE (organization_id, slug)
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_aiobs_datasets_org ON aiobs_datasets(organization_id)`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS aiobs_dataset_examples (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        dataset_id UUID NOT NULL,
        organization_id UUID NOT NULL,
        input JSONB NOT NULL DEFAULT '{}',
        expected_output JSONB,
        source_trace_id VARCHAR(255),
        source_span_id VARCHAR(255),
        metadata JSONB NOT NULL DEFAULT '{}',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        deleted_at TIMESTAMPTZ,
        CONSTRAINT fk_aiobs_dataset_examples_dataset
          FOREIGN KEY (dataset_id) REFERENCES aiobs_datasets(id) ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_aiobs_dataset_examples_dataset ON aiobs_dataset_examples(dataset_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_aiobs_dataset_examples_org ON aiobs_dataset_examples(organization_id)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS aiobs_dataset_examples`);
    await queryRunner.query(`DROP TABLE IF EXISTS aiobs_datasets`);
  }
}
