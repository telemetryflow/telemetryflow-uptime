import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { PERMISSIONS_KEY } from "../../../../auth/decorators/permissions.decorator";

/**
 * Authorizes API-key READ access to telemetry. Ingestion keys live on agent
 * hosts and in CI, so authenticating a key is not enough to read data with it.
 * Runs after IngestionAuthGuard; fails closed when nothing is declared.
 */
@Injectable()
export class ApiKeyReadGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<string[]>(
      PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );
    const held: string[] =
      context.switchToHttp().getRequest().apiKey?.permissions ?? [];

    const allowed = (required ?? []).some((permission) => {
      const parts = permission.split(":");
      const broad = `${parts[0]}:${parts[parts.length - 1]}`;
      return held.includes(permission) || held.includes(broad);
    });

    if (!allowed) {
      throw new ForbiddenException(
        `API key lacks permission: ${(required ?? []).join(" or ")}`,
      );
    }
    return true;
  }
}
