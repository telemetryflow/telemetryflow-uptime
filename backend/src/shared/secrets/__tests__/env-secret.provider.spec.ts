import { EnvSecretProvider } from '../providers/env-secret.provider';

describe('EnvSecretProvider', () => {
  const provider = new EnvSecretProvider();
  const KEY = 'TFO_TEST_SECRET_KEY';

  afterEach(() => {
    delete process.env[KEY];
  });

  it('has the stable name "env"', () => {
    expect(provider.name).toBe('env');
  });

  it('returns the env value when set', async () => {
    process.env[KEY] = 'value';
    await expect(provider.get(KEY)).resolves.toBe('value');
  });

  it('treats an empty string as absent', async () => {
    process.env[KEY] = '';
    await expect(provider.get(KEY)).resolves.toBeUndefined();
  });

  it('returns undefined for an unset key', async () => {
    await expect(provider.get(KEY)).resolves.toBeUndefined();
  });
});
