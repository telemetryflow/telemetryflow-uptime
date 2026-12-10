import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { JwtModule } from "@nestjs/jwt";

import { getJwtModuleOptions } from "../auth/config/jwt.config";

import { SsoProviderEntity } from "./infrastructure/entities/SsoProvider.entity";
import { SsoConnectionEntity } from "./infrastructure/entities/SsoConnection.entity";
import { UserEntity } from "../iam/infrastructure/persistence/entities/User.entity";
import { UserRoleEntity } from "../iam/infrastructure/persistence/entities/UserRole.entity";
import { RoleEntity } from "../iam/infrastructure/persistence/entities/RoleEntity";

import { SsoService } from "./sso.service";
import { SsoController } from "./sso.controller";
import { OAuth2ProviderFactory } from "./providers/oauth2.provider";

@Module({
  imports: [
    TypeOrmModule.forFeature([
      SsoProviderEntity,
      SsoConnectionEntity,
      UserEntity,
      UserRoleEntity,
      RoleEntity,
    ]),
    // SECURITY (H3): use the hardened shared JWT config (fail-fast secret, NO
    // insecure "default-secret" fallback, algorithm pinned, RS256-aware) instead
    // of a local HS256 module with a weak default. (Full SSO token revocation +
    // short-lived access/refresh via TokenService remains a documented follow-up.)
    JwtModule.register(getJwtModuleOptions()),
  ],
  controllers: [SsoController],
  providers: [SsoService, OAuth2ProviderFactory],
  exports: [SsoService],
})
export class SsoModule {}
