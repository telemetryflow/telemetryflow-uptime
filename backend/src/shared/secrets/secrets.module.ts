import { Global, Logger, Module } from '@nestjs/common';
import { SECRET_PROVIDER } from './interfaces/secret-provider.interface';
import { EnvSecretProvider } from './providers/env-secret.provider';
import { AwsSsmSecretProvider } from './providers/aws-ssm-secret.provider';
import { SecretsService } from './secrets.service';

/**
 * SecretsModule (Global)
 *
 * Provides SecretsService platform-wide. The active backend is chosen by the
 * `SECRETS_PROVIDER` feature flag at startup:
 *
 *   SECRETS_PROVIDER=env       → EnvSecretProvider     (DEFAULT — process.env)
 *   SECRETS_PROVIDER=aws-ssm   → AwsSsmSecretProvider  (AWS SSM Parameter Store)
 *
 * `env` is intentionally the default for the TFO monolith; `aws-ssm` is opt-in.
 * (Vault and other backends can be added as further providers behind the flag.)
 */
@Global()
@Module({
  providers: [
    EnvSecretProvider,
    AwsSsmSecretProvider,
    {
      provide: SECRET_PROVIDER,
      useFactory: (env: EnvSecretProvider, ssm: AwsSsmSecretProvider) => {
        const flag = (process.env.SECRETS_PROVIDER ?? 'env').toLowerCase();
        switch (flag) {
          case 'aws-ssm':
            return ssm;
          case 'env':
            return env;
          default:
            new Logger('SecretsModule').warn(
              `Unknown SECRETS_PROVIDER='${flag}', falling back to 'env'.`,
            );
            return env;
        }
      },
      inject: [EnvSecretProvider, AwsSsmSecretProvider],
    },
    SecretsService,
  ],
  exports: [SecretsService, SECRET_PROVIDER],
})
export class SecretsModule {}
