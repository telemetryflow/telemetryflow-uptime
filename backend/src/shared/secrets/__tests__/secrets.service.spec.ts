import { SecretsService } from '../secrets.service';
import { ISecretProvider } from '../interfaces/secret-provider.interface';

class FakeProvider implements ISecretProvider {
  readonly name = 'fake';
  public calls = 0;
  constructor(private readonly store: Record<string, string>) {}
  async get(key: string): Promise<string | undefined> {
    this.calls++;
    return this.store[key];
  }
}

describe('SecretsService', () => {
  const build = (store: Record<string, string> = {}) => {
    const provider = new FakeProvider(store);
    return { service: new SecretsService(provider), provider };
  };

  describe('get', () => {
    it('returns the provider value when present', async () => {
      const { service } = build({ API_KEY: 'sekret' });
      await expect(service.get('API_KEY')).resolves.toBe('sekret');
    });

    it('returns the fallback when the secret is absent', async () => {
      const { service } = build();
      await expect(service.get('MISSING', 'default')).resolves.toBe('default');
    });

    it('returns undefined when absent and no fallback given', async () => {
      const { service } = build();
      await expect(service.get('MISSING')).resolves.toBeUndefined();
    });

    it('caches within the TTL (provider hit only once)', async () => {
      const { service, provider } = build({ K: 'v' });
      await service.get('K');
      await service.get('K');
      expect(provider.calls).toBe(1);
    });
  });

  describe('require', () => {
    it('throws a clear error when a required secret is absent', async () => {
      const { service } = build();
      await expect(service.require('DB_PASSWORD')).rejects.toThrow(
        /Required secret 'DB_PASSWORD' is not configured/,
      );
    });

    it('returns the value when present', async () => {
      const { service } = build({ DB_PASSWORD: 'pw' });
      await expect(service.require('DB_PASSWORD')).resolves.toBe('pw');
    });
  });

  describe('resolve', () => {
    it('returns a plain string unchanged', async () => {
      const { service, provider } = build();
      await expect(service.resolve('https://example.com')).resolves.toBe(
        'https://example.com',
      );
      expect(provider.calls).toBe(0);
    });

    it('resolves the ${SECRET:KEY} reference form', async () => {
      const { service } = build({ WEBHOOK: 'https://hook' });
      await expect(service.resolve('${SECRET:WEBHOOK}')).resolves.toBe(
        'https://hook',
      );
    });

    it('resolves the secret://KEY reference form', async () => {
      const { service } = build({ WEBHOOK: 'https://hook' });
      await expect(service.resolve('secret://WEBHOOK')).resolves.toBe(
        'https://hook',
      );
    });

    it('returns undefined for an empty/undefined ref', async () => {
      const { service } = build();
      await expect(service.resolve(undefined)).resolves.toBeUndefined();
      await expect(service.resolve('')).resolves.toBeUndefined();
    });
  });

  it('exposes the active provider name', () => {
    const { service } = build();
    expect(service.providerName).toBe('fake');
  });
});
