import 'reflect-metadata';
import { Cacheable, CacheEvict } from '../cacheable.decorator';
import type { CacheService } from '../../cache.service';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

type MockCache = jest.Mocked<Pick<CacheService, 'get' | 'set' | 'delete' | 'deletePattern'>>;

function makeMockCache(hit: unknown = null): MockCache {
  return {
    get: jest.fn().mockResolvedValue(hit),
    set: jest.fn().mockResolvedValue(undefined),
    delete: jest.fn().mockResolvedValue(undefined),
    deletePattern: jest.fn().mockResolvedValue(0),
  };
}

// ---------------------------------------------------------------------------
// Cacheable
// ---------------------------------------------------------------------------

describe('Cacheable decorator', () => {
  it('returns the original method result on a cache miss', async () => {
    class Svc {
      cacheService = makeMockCache(null);
      @Cacheable({ prefix: 'x', ttl: 60 })
      async fetchData(id: string): Promise<string> { return `fetched-${id}`; }
    }
    const svc = new Svc();
    expect(await svc.fetchData('42')).toBe('fetched-42');
  });

  it('stores the result in cache after a miss', async () => {
    class Svc {
      cacheService = makeMockCache(null);
      @Cacheable({ prefix: 'test', ttl: 60 })
      async fetchData(id: string): Promise<string> { return `data-${id}`; }
    }
    const svc = new Svc();
    await svc.fetchData('7');
    expect(svc.cacheService.set).toHaveBeenCalledWith(
      expect.stringContaining('7'),
      'data-7',
      expect.objectContaining({ ttl: 60 }),
    );
  });

  it('returns the cached value on a cache hit without calling the original method', async () => {
    const body = jest.fn<Promise<string>, [string]>().mockResolvedValue('never-called');
    class Svc {
      cacheService = makeMockCache('cached-result');
      @Cacheable({ prefix: 'hit', ttl: 60 })
      async fetchData(id: string): Promise<string> { return body(id); }
    }
    const svc = new Svc();
    const result = await svc.fetchData('1');
    expect(result).toBe('cached-result');
    expect(body).not.toHaveBeenCalled();
  });

  it('falls back to the original method when cacheService is not injected', async () => {
    class Svc {
      // deliberately no cacheService property
      @Cacheable({ prefix: 'noop' })
      async fetchData(id: string): Promise<string> { return `fallback-${id}`; }
    }
    const svc = new Svc();
    expect(await svc.fetchData('x')).toBe('fallback-x');
  });

  it('uses the keyGenerator to build the cache lookup key', async () => {
    class Svc {
      cacheService = makeMockCache(null);
      @Cacheable({ prefix: 'custom', keyGenerator: (id: unknown) => `id-${id}` })
      async fetchData(id: string): Promise<string> { return `v-${id}`; }
    }
    const svc = new Svc();
    await svc.fetchData('99');
    expect(svc.cacheService.get).toHaveBeenCalledWith('custom:id-99');
  });

  it('skips caching when the condition function returns false', async () => {
    class Svc {
      cacheService = makeMockCache(null);
      @Cacheable({ prefix: 'cond', condition: () => false })
      async fetchData(id: string): Promise<string> { return `v-${id}`; }
    }
    const svc = new Svc();
    await svc.fetchData('x');
    expect(svc.cacheService.set).not.toHaveBeenCalled();
  });

  it('uses the class and method name as the default prefix', async () => {
    class MyService {
      cacheService = makeMockCache(null);
      @Cacheable({ ttl: 10 })
      async doWork(): Promise<string> { return 'done'; }
    }
    const svc = new MyService();
    await svc.doWork();
    expect(svc.cacheService.get).toHaveBeenCalledWith(
      expect.stringContaining('MyService:doWork'),
    );
  });
});

// ---------------------------------------------------------------------------
// CacheEvict
// ---------------------------------------------------------------------------

describe('CacheEvict decorator', () => {
  it('calls deletePattern when allEntries is true', async () => {
    class Svc {
      cacheService = makeMockCache();
      @CacheEvict({ prefix: 'user', allEntries: true })
      async update(_id: string): Promise<void> {}
    }
    const svc = new Svc();
    await svc.update('1');
    expect(svc.cacheService.deletePattern).toHaveBeenCalledWith('user:*');
  });

  it('calls delete with the static key when the key option is set', async () => {
    class Svc {
      cacheService = makeMockCache();
      @CacheEvict({ prefix: 'cfg', key: 'global' })
      async reset(): Promise<void> {}
    }
    const svc = new Svc();
    await svc.reset();
    expect(svc.cacheService.delete).toHaveBeenCalledWith('cfg:global');
  });

  it('uses the keyGenerator to build the eviction key', async () => {
    class Svc {
      cacheService = makeMockCache();
      @CacheEvict({ prefix: 'item', keyGenerator: (id: unknown) => `item-${id}` })
      async remove(_id: string): Promise<void> {}
    }
    const svc = new Svc();
    await svc.remove('7');
    expect(svc.cacheService.delete).toHaveBeenCalledWith('item:item-7');
  });

  it('executes the original method and returns its result before evicting', async () => {
    class Svc {
      cacheService = makeMockCache();
      @CacheEvict({ prefix: 'user', allEntries: true })
      async update(_id: string): Promise<string> { return 'updated'; }
    }
    const svc = new Svc();
    const result = await svc.update('1');
    expect(result).toBe('updated');
    expect(svc.cacheService.deletePattern).toHaveBeenCalled();
  });

  it('still returns the method result when cacheService is not available', async () => {
    class Svc {
      @CacheEvict({ prefix: 'x', allEntries: true })
      async doWork(): Promise<string> { return 'ok'; }
    }
    const svc = new Svc();
    expect(await svc.doWork()).toBe('ok');
  });
});
