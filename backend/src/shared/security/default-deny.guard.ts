import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
  UnauthorizedException,
} from "@nestjs/common";

import { hasAuthentication, isPublicRoute } from "./route-security";

/**
 * Global (APP_GUARD) fail-closed backstop. It does not authenticate anyone: it
 * refuses to serve a route that has neither an authentication guard nor an
 * explicit `@Public(reason)`, so a forgotten `@UseGuards` yields 401 instead of
 * an anonymous endpoint.
 */
@Injectable()
export class DefaultDenyGuard implements CanActivate {
  private readonly logger = new Logger(DefaultDenyGuard.name);

  canActivate(context: ExecutionContext): boolean {
    const handler = context.getHandler();
    const controller = context.getClass();

    if (isPublicRoute(handler) || hasAuthentication(handler, controller)) {
      return true;
    }

    this.logger.error(
      `Denied ${controller.name}.${handler.name}: no authentication guard and not @Public`,
    );
    throw new UnauthorizedException("Authentication required");
  }
}
