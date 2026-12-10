import { DataSource } from 'typeorm';
import { BaseSeed } from '../../../../../database/shared/BaseSeed';
import { primaryOrg } from '../../../../../database/shared/SeedTenancy';

/**
 * Seed one demo RUM app for the default (primary) organization.
 * Migration range: 1726* (RUM module)
 *
 * Brand-neutral, no secrets: the public key is a non-sensitive PLACEHOLDER ingestion
 * identifier (public keys are safe to ship in browser bundles by design — the security
 * boundary is the server-side origin allowlist, not key secrecy). Origins are the
 * public TFO demo origins (https) only.
 * Idempotent: keyed on public_key — an existing demo app has its origin allowlist
 * SYNCED to the seed values so allowlist changes reach already-seeded deployments.
 *
 * No TypeORM entity exists in Wave 1 (store-only), so this inserts via raw SQL against the
 * rum_apps table created by 1726000000001-CreateRumApps.
 */
export class SeedRumApp extends BaseSeed {
  name = 'SeedRumApp';
  moduleName = 'rum';
  order = 1726000000005;
  dependencies = ['OrganizationsSeed'];

  private static readonly DEMO_PUBLIC_KEY = 'tfo_rum_pk_DEMO000000000000000000000000';

  /** Demo origin allowlist — the public TFO demo origins only. */
  private static readonly DEMO_ORIGINS = [
    'https://telemetryflow.id',
    'https://demo.telemetryflow.id',
  ];

  async run(dataSource: DataSource): Promise<void> {
    this.log('Seeding demo RUM app for the default organization...');

    const org = await this.findRecord<{ organization_id: string }>(
      dataSource,
      'organizations',
      { code: primaryOrg().code },
    );
    if (!org) {
      this.logError(`Default organization ${primaryOrg().code} not found, skipping.`);
      return;
    }
    const organizationId = org.organization_id;

    const existing = await this.findRecord<{ id: string }>(
      dataSource,
      'rum_apps',
      { public_key: SeedRumApp.DEMO_PUBLIC_KEY },
    );
    if (existing) {
      // Sync semantics: the demo app may already exist from an earlier seed run
      // with a stale allowlist — update it so origin changes propagate instead
      // of being silently skipped.
      await dataSource.query(
        `UPDATE rum_apps
         SET origin_allowlist = $1::jsonb, is_active = true, updated_at = CURRENT_TIMESTAMP
         WHERE id = $2::uuid`,
        [JSON.stringify(SeedRumApp.DEMO_ORIGINS), existing.id],
      );
      this.logSuccess(`Synced demo RUM app origins (${SeedRumApp.DEMO_PUBLIC_KEY}).`);
      return;
    }

    await dataSource.query(
      `INSERT INTO rum_apps
        (organization_id, name, public_key, origin_allowlist, sampling_head_rate, is_active)
       VALUES ($1, $2, $3, $4::jsonb, $5, $6)`,
      [
        organizationId,
        'Demo Web App',
        SeedRumApp.DEMO_PUBLIC_KEY,
        JSON.stringify(SeedRumApp.DEMO_ORIGINS),
        1.0,
        true,
      ],
    );

    this.logSuccess(`Inserted demo RUM app (${SeedRumApp.DEMO_PUBLIC_KEY}).`);
  }
}
