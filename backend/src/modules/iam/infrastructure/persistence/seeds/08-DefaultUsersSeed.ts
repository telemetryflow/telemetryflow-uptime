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
import { randomBytes, randomUUID } from "crypto";
import * as argon2 from "argon2";
import { BaseSeed } from "../../../../../database/shared/BaseSeed";
import {
  SEED_ORGANIZATIONS,
  primaryOrg,
  BRAND_IDENTITY,
  SEED_ROLE_NAMES,
} from "../../../../../database/shared/SeedTenancy";

const MIN_SEED_PASSWORD_LENGTH = 12;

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
    // No credential is ever hardcoded. Seeded accounts share the password given
    // in SEED_DEFAULT_PASSWORD (read at seed time, never logged) and every
    // account is flagged force_password_change. The hidden internal account gets
    // a random, never-disclosed password (reset via the admin tooling if needed).
    const seedPassword = process.env.SEED_DEFAULT_PASSWORD;
    if (!seedPassword || seedPassword.length < MIN_SEED_PASSWORD_LENGTH) {
      this.logError(
        `SEED_DEFAULT_PASSWORD must be set (min ${MIN_SEED_PASSWORD_LENGTH} chars) to seed default users. Skipping.`,
      );
      return;
    }
    const sharedHash = await argon2.hash(seedPassword);
    const passwords = {
      superHuman: await argon2.hash(randomBytes(32).toString("hex")),
      superAdmin: sharedHash,
      admin: sharedHash,
      developer: sharedHash,
      viewer: sharedHash,
      demo: sharedHash,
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
        forcePasswordChange: true,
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
          forcePasswordChange: true,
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
      this.log("Seeded users use SEED_DEFAULT_PASSWORD and must change it on first login.");
    }
  }
}
