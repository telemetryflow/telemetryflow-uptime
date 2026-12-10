import { Injectable, UnauthorizedException } from "@nestjs/common";
import { PassportStrategy } from "@nestjs/passport";
import { ExtractJwt, Strategy } from "passport-jwt";
import { ConfigService } from "@nestjs/config";
import { AuthService } from "../auth.service";
import { getJwtAlgorithmConfig } from "../config/jwt.config";
import {
  JwtPayload,
  AuthenticatedUser,
} from "../interfaces/jwt-payload.interface";

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private readonly configService: ConfigService,
    private readonly authService: AuthService,
  ) {
    // Resolve the SAME algorithm + verification key the signing side uses:
    // RS256 (public key) when a keypair is configured, HS256 (shared secret)
    // otherwise. Pinning `algorithms` to exactly the configured one prevents
    // the `alg:none` footgun and algorithm-confusion attacks (e.g. submitting
    // an HS256 token signed with the RS256 public key).
    const algo = getJwtAlgorithmConfig();
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: algo.verificationKey,
      algorithms: [algo.algorithm],
    });
  }

  async validate(payload: JwtPayload): Promise<AuthenticatedUser> {
    const user = await this.authService.validateUser(payload);

    if (!user) {
      throw new UnauthorizedException("Invalid or expired token");
    }

    return user;
  }
}
