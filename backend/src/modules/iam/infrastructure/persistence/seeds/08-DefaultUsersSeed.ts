/**
 * IAM Seed: Default Users (TELEMETRYFLOW Platform)
 * Order: 08 (depends on organizations, tenants, roles)
 *
 * Email pattern: {username}.{platform}@telemetryflow.id
 *   usernames: superadmin | administrator | developer | viewer | demo
 *   platform: telemetryflow | demo
 *
 * + 1 hidden internal Super Human (super.human@telemetryflow.id).
 *
 * Access model (see database/shared/SeedTenancy):
 *   Super Human        — hidden, multi-region unrestricted
 *   Super Admin        — region-scoped (full access within region)
 *   Administrator      — organization-scoped (full CRUD within org)
 *   Developer          — organization-scoped (CRU, no delete)
 *   Viewer             — organization-scoped (read-only)
 *   Demo               — organization-scoped, read-only
 */

import { DataSource } from "typeorm";
import { randomUUID } from "crypto";
import * as argon2 from "argon2";
import { BaseSeed } from "../../../../../database/shared/BaseSeed";
import {
  SEED_ORGANIZATIONS,
  primaryOrg,
  BRAND_IDENTITY,
  SEED_ROLE_NAMES,
} from "../../../../../database/shared/SeedTenancy";

export class DefaultUsersSeed extends BaseSeed {
  name = "DefaultUsersSeed";
  moduleName = "iam";
  order = 8;
  dependencies = ["OrganizationsSeed", "TenantsSeed", "RolesSeed"];

  async run(dataSource: DataSource): Promise<void> {
    this.log("Seeding default users...");

    // ── Roles ──────────────────────────────────────────────────────────────
    const superHumanRole = await this.findRecord<{ id: string }>(dataSource, "roles", { name: SEED_ROLE_NAMES.superHuman });
    const superAdminRole = await this.findRecord<{ id: string }>(dataSource, "roles", { name: SEED_ROLE_NAMES.superAdmin });
    const adminRole      = await this.findRecord<{ id: string }>(dataSource, "roles", { name: SEED_ROLE_NAMES.administrator });
    const developerRole  = await this.findRecord<{ id: string }>(dataSource, "roles", { name: SEED_ROLE_NAMES.developer });
    const viewerRole     = await this.findRecord<{ id: string }>(dataSource, "roles", { name: SEED_ROLE_NAMES.viewer });
    const demoRole       = await this.findRecord<{ id: string }>(dataSource, "roles", { name: SEED_ROLE_NAMES.demo });

    if (!superAdminRole || !adminRole) {
      this.logError("Required roles not found. Run RolesSeed first.");
      return;
    }

    // ── Org + tenant map ───────────────────────────────────────────────────
    const orgMap: Record<string, { orgId: string; tenantId: string; regionCode: string }> = {};

    for (const org of SEED_ORGANIZATIONS) {
      const orgRecord = await this.findRecord<{ organization_id: string }>(
        dataSource, "organizations", { code: org.code },
      );
      const tenantRecord = await this.findRecord<{ tenant_id: string }>(
        dataSource, "tenants", { code: org.tenants[0].code },
      );
      if (!orgRecord || !tenantRecord) {
        this.logError(`Org or tenant not found for ${org.code}, skipping its users.`);
        continue;
      }
      orgMap[org.code] = {
        orgId: orgRecord.organization_id,
        tenantId: tenantRecord.tenant_id,
        regionCode: org.regionCode,
      };
    }

    const primary = orgMap[primaryOrg().code];
    if (!primary) {
      this.logError("Primary org not resolved. Aborting.");
      return;
    }

    // ── Passwords ──────────────────────────────────────────────────────────
    // SECURITY: default-user passwords come from the SEED_DEFAULT_PASSWORD
    // deployment secret — they are NOT hardcoded production credentials. When the
    // secret is absent/too short we FAIL CLOSED in production (skip the seed so no
    // known-password account is ever created) and fall back to documented
    // development defaults ONLY outside production (so local dev / test / CI keep
    // working). `force_password_change` is set true only for the real
    // deployment-secret path (rotation enforced).
    const envPassword = (process.env.SEED_DEFAULT_PASSWORD ?? "").trim();
    const useEnvPassword = envPassword.length >= 12;
    const isProduction =
      (process.env.NODE_ENV ?? "").toLowerCase() === "production";

    if (!useEnvPassword && isProduction) {
      this.logError(
        "SEED_DEFAULT_PASSWORD is unset or shorter than 12 chars — skipping the " +
          "default-users seed in production. No hardcoded-password accounts are " +
          "created. Set SEED_DEFAULT_PASSWORD (>=12 chars) to seed default users.",
      );
      return;
    }

    // Rotation is forced only when a real deployment secret is used. Development
    // defaults stay usable (no forced change) so documented local logins work.
    const mustRotate = useEnvPassword;

    // Development fallbacks — reachable ONLY when SEED_DEFAULT_PASSWORD is unset
    // outside production (the production path returned above).
    const devDefaults = {
      superHuman: "SuperHuman@654123",
      superAdmin: "SuperAdmin@654123",
      admin: "Admin@654123",
      developer: "Developer@654123",
      viewer: "Viewer@654123",
      demo: "Demo@654123",
    };
    const hashFor = (devDefault: string): Promise<string> =>
      argon2.hash(useEnvPassword ? envPassword : devDefault);
    const passwords = {
      superHuman: await hashFor(devDefaults.superHuman),
      superAdmin: await hashFor(devDefaults.superAdmin),
      admin: await hashFor(devDefaults.admin),
      developer: await hashFor(devDefaults.developer),
      viewer: await hashFor(devDefaults.viewer),
      demo: await hashFor(devDefaults.demo),
    };

    // ── User list ──────────────────────────────────────────────────────────
    interface UserDef {
      email: string;
      firstName: string;
      lastName: string;
      roleId: string | undefined;
      password: string;
      timezone: string;
      locale: string;
      orgId: string;
      tenantId: string;
      /** NULL = multi-region unrestricted; region code = region-scoped */
      regionScope: string | null;
      /** Hidden accounts never appear in user data rows */
      isHidden: boolean;
      forcePasswordChange: boolean;
    }

    const users: UserDef[] = [];

    // ── Super Human (internal, hidden, multi-region) ───────────────────────
    if (superHumanRole) {
      users.push({
        email: BRAND_IDENTITY.superHumanEmail,
        firstName: "Super", lastName: "Human",
        roleId: superHumanRole.id,
        password: passwords.superHuman,
        timezone: "UTC", locale: "en-US",
        orgId: primary.orgId, tenantId: primary.tenantId,
        regionScope: null,   // no region filter — multi-region
        isHidden: true,      // excluded from every user listing row
        // Hardened (H6): the hidden highest-privilege account must rotate its
        // seeded password on first login, like every other seeded account.
        forcePasswordChange: mustRotate,
      });
    }

    // ── {username}.{platform}@{BRAND_IDENTITY.domain} — every username on every org ───
    const roleUsers: Array<{
      prefix: string;
      firstName: string;
      roleId?: string;
      password: string;
      timezone: string;
    }> = [
      { prefix: "superadmin",     firstName: "Super",        roleId: superAdminRole.id, password: passwords.superAdmin, timezone: "UTC" },
      { prefix: "administrator",  firstName: "Administrator", roleId: adminRole.id,      password: passwords.admin,      timezone: "America/Los_Angeles" },
      { prefix: "developer",      firstName: "Developer",     roleId: developerRole?.id, password: passwords.developer,  timezone: "America/Los_Angeles" },
      { prefix: "viewer",         firstName: "Viewer",        roleId: viewerRole?.id,     password: passwords.viewer,     timezone: "America/Los_Angeles" },
      { prefix: "demo",           firstName: "Demo",          roleId: demoRole?.id,       password: passwords.demo,       timezone: "UTC" },
    ];

    for (const org of SEED_ORGANIZATIONS) {
      const ctx = orgMap[org.code];
      if (!ctx) continue;

      for (const role of roleUsers) {
        users.push({
          email: `${role.prefix}.${org.emailLabel}@${BRAND_IDENTITY.domain}`,
          firstName: role.firstName,
          lastName: org.name,
          roleId: role.roleId,
          password: role.password,
          timezone: role.timezone, locale: "en-US",
          orgId: ctx.orgId, tenantId: ctx.tenantId,
          regionScope: ctx.regionCode, // region-scoped per org topology
          isHidden: false,
          forcePasswordChange: mustRotate,
        });
      }
    }

    // ── Insert ─────────────────────────────────────────────────────────────
    let inserted = 0;
    let repaired = 0;
    for (const user of users) {
      const exists = await this.recordExists(dataSource, "users", { email: user.email });

      if (!exists) {
        const userId = randomUUID();

        await dataSource.query(
          `INSERT INTO "users" (
            "id", "email", "password", "firstName", "lastName",
            "organization_id", "tenant_id", "isActive", "emailVerified",
            "force_password_change", "timezone", "locale",
            "region_scope", "is_hidden"
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
          [
            userId,
            user.email,
            user.password,
            user.firstName,
            user.lastName,
            user.orgId,
            user.tenantId,
            true,
            true,  // Pre-verified for seed users
            user.forcePasswordChange,
            user.timezone,
            user.locale,
            user.regionScope,
            user.isHidden,
          ],
        );

        if (user.roleId) {
          await dataSource.query(
            `INSERT INTO "user_roles" ("user_id", "role_id") VALUES ($1, $2)`,
            [userId, user.roleId],
          );
        }

        this.logSuccess(user.isHidden ? "Created internal account" : `Created user: ${user.email}`);
        inserted++;
      } else {
        // SELF-HEAL: an existing seed user may predate the current org/tenant
        // assignment (e.g. created by an older seed revision) and carry a NULL
        // organization_id / tenant_id. A NULL org makes EVERY org-scoped
        // /api/v2 endpoint return 400 "User must belong to an organization"
        // (15+ controllers guard on req.user.organizationId), so the account
        // appears to work on login but sees no data. Backfill the scope to
        // this deployment's own seed org/tenant — but ONLY when it is NULL, via
        // COALESCE, so a user legitimately moved to a different org/tenant is
        // NEVER clobbered. Parameterized + idempotent (re-running changes
        // nothing once scope is set). RETURNING tells us if a row was repaired.
        const repairedRows = await dataSource.query(
          `UPDATE "users"
             SET "organization_id" = COALESCE("organization_id", $2),
                 "tenant_id"       = COALESCE("tenant_id", $3)
           WHERE "email" = $1
             AND ("organization_id" IS NULL OR "tenant_id" IS NULL)
           RETURNING "email"`,
          [user.email, user.orgId, user.tenantId],
        );

        if (Array.isArray(repairedRows) && repairedRows.length > 0) {
          this.logSuccess(`Repaired org/tenant scope for existing user: ${user.email}`);
          repaired++;
        } else {
          this.logSkip(`User exists: ${user.email}`);
        }
      }
    }

    this.log(
      `Default users seeded: ${inserted} created, ${repaired} repaired, ${users.length - inserted - repaired} skipped`,
    );
    if (inserted > 0) {
      // SECURITY: never log plaintext credentials or the default scheme. The
      // password source is SEED_DEFAULT_PASSWORD (production) or documented
      // development defaults (non-production).
      this.log(
        useEnvPassword
          ? "Default users seeded from SEED_DEFAULT_PASSWORD; rotation is required on first login."
          : "Default users seeded with DEVELOPMENT defaults (non-production) — see docs for credentials.",
      );
    }
  }
}
