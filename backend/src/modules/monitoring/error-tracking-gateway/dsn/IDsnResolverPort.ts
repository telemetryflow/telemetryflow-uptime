/**
 * DSN resolver port — maps a DSN public key to the owning tenant/project. The
 * real implementation looks up `error_projects.sentry_public_key`; the module
 * binds a stub that accepts any well-formed key (RUNTIME-VERIFY the DB lookup
 * once wired).
 */
export const DSN_RESOLVER_PORT = "DSN_RESOLVER_PORT";

export interface ResolvedProject {
  tenantId: string;
  projectId: string;
  publicKey: string;
}

export interface IDsnResolverPort {
  resolve(publicKey: string): Promise<ResolvedProject | null>;
}
