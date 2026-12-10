/**
 * A cache sits in front of the org-filtered query, so a key without the
 * organization hands tenant A's cached rows to tenant B.
 */
import * as fs from "fs";
import * as path from "path";
import * as ts from "typescript";

import { GetInstanceMetricsHandler } from "../../../modules/monitoring/database/db-postgresql/application/handlers/GetInstanceMetrics.handler";
import { AwsClientFactory as RdsMysqlClientFactory } from "../../../modules/monitoring/database/db-aws-rds-mysql/infrastructure/aws/aws-client.factory";
import { AwsClientFactory as RdsPostgresClientFactory } from "../../../modules/monitoring/database/db-aws-rds-postgresql/infrastructure/aws/aws-client.factory";

const SRC = path.resolve(__dirname, "../../..");

function sources(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      return entry.name === "__tests__" ? [] : sources(full);
    }
    return full.endsWith(".ts") && !full.endsWith(".spec.ts") ? [full] : [];
  });
}

describe("cache keys are tenant scoped", () => {
  it("every MetricsCache.buildKey call carries the organization", () => {
    const unscoped: string[] = [];

    for (const file of sources(SRC)) {
      const text = fs.readFileSync(file, "utf8");
      if (!text.includes("MetricsCache.buildKey(")) continue;
      const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);

      const visit = (node: ts.Node): void => {
        if (
          ts.isCallExpression(node) &&
          node.expression.getText(source) === "MetricsCache.buildKey"
        ) {
          const argument = node.arguments[0];
          const names =
            argument && ts.isObjectLiteralExpression(argument)
              ? argument.properties.map((p) => p.name?.getText(source))
              : [];
          // `filter` objects carry organizationId and are serialized whole.
          if (!["organizationId", "org", "filter"].some((x) => names.includes(x))) {
            const { line } = source.getLineAndCharacterOfPosition(node.getStart(source));
            unscoped.push(`${path.relative(SRC, file)}:${line + 1}`);
          }
        }
        ts.forEachChild(node, visit);
      };
      visit(source);
    }

    expect(unscoped).toEqual([]);
  });

  it("does not serve one organization's cached metrics to another", async () => {
    const repository = {
      getTimeSeries: jest.fn(({ organizationId }) =>
        Promise.resolve(organizationId === "org-a" ? [{ value: 42 }] : []),
      ),
    };
    const handler = new GetInstanceMetricsHandler(repository as any);
    const query = { instanceId: "instance-of-org-a", metricNames: ["x"], step: 60 };

    await handler.execute({ ...query, organizationId: "org-a" } as any);
    const leaked = await handler.execute({ ...query, organizationId: "org-b" } as any);

    expect(leaked).toEqual([]);
  });
});

describe("cached AWS clients require the same credential material", () => {
  const base = { region: "ap-southeast-3", accessKeyId: "AKIAEXAMPLE" };

  it("RDS MySQL: knowing an access key id does not return the owner's client", async () => {
    const factory = new RdsMysqlClientFactory({ decrypt: (v: string) => v } as any);
    const owner = { ...base, encryptedSecretKey: "owner-secret" };
    const intruder = { ...base, encryptedSecretKey: "guessed" };

    const owned = await factory.getRdsClient(owner);
    expect((await factory.getRdsClient(intruder)) === owned).toBe(false);
    expect((await factory.getRdsClient({ ...owner })) === owned).toBe(true);
  });

  it("RDS PostgreSQL: knowing an access key id does not return the owner's client", async () => {
    const factory = new RdsPostgresClientFactory();
    const owner = { ...base, secretAccessKey: "owner-secret" };
    const intruder = { ...base, secretAccessKey: "guessed" };

    const owned = await factory.getRDSClient(owner);
    expect((await factory.getRDSClient(intruder)) === owned).toBe(false);
    expect((await factory.getRDSClient({ ...owner })) === owned).toBe(true);
  });
});
