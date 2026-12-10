import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * AI Observability — registered agents (Agent Swarm registry).
 *
 * A registered agent is a named, org-scoped AI application/agent whose traces
 * are tracked. Drives the Agent Swarm grid (status, owner) and links a logical
 * agent name to its emitted trace `name`/`kind`.
 */
export class CreateAiObsRegisteredAgentsTable1725200000050
  implements MigrationInterface
{
  name = "CreateAiObsRegisteredAgentsTable1725200000050";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS aiobs_registered_agents (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        organization_id UUID NOT NULL,
        workspace_id UUID,
        tenant_id UUID,
        name VARCHAR(255) NOT NULL,
        slug VARCHAR(255) NOT NULL,
        description TEXT,
        agent_kind VARCHAR(50) NOT NULL DEFAULT 'agent',
        owner VARCHAR(255),
        source VARCHAR(50) NOT NULL DEFAULT 'first_party',
        status VARCHAR(50) NOT NULL DEFAULT 'active',
        metadata JSONB NOT NULL DEFAULT '{}',
        created_by UUID,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        deleted_at TIMESTAMPTZ,
        CONSTRAINT uq_aiobs_registered_agents_org_slug UNIQUE (organization_id, slug)
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_aiobs_registered_agents_org ON aiobs_registered_agents(organization_id)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS aiobs_registered_agents`);
  }
}
