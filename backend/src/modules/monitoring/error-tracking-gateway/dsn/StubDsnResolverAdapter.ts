import { Injectable } from "@nestjs/common";
import { IDsnResolverPort, ResolvedProject } from "./IDsnResolverPort";

/**
 * Stub DSN resolver — accepts any well-formed (hex) public key and returns a
 * placeholder project. RUNTIME-VERIFY: the real adapter must look up
 * `error_projects.sentry_public_key` (tenant-scoped) and return null for unknown
 * keys so unknown DSNs get 401.
 */
@Injectable()
export class StubDsnResolverAdapter implements IDsnResolverPort {
  async resolve(publicKey: string): Promise<ResolvedProject | null> {
    if (!/^[a-f0-9]{16,}$/i.test(publicKey)) return null;
    return { tenantId: "stub-tenant", projectId: "stub-project", publicKey };
  }
}
