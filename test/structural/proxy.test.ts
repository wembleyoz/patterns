import { describe, expect, it, vi } from 'vitest';
import {
  AccessDeniedError,
  createCachingProxy,
  createInterceptor,
  createProtectionProxy,
  createVirtualProxy,
} from '../../src/structural/proxy.js';

class YouTubeClient {
  calls = 0;
  #secret = 'token';
  listVideos(channel: string) {
    this.calls++;
    return [`${channel}-1`, `${channel}-2`];
  }
  async getInfo(id: string) {
    this.calls++;
    if (id === 'bad') throw new Error('not found');
    return { id, token: this.#secret };
  }
}

describe('Proxy', () => {
  it('creates the real object lazily (virtual proxy)', () => {
    const factory = vi.fn(() => new YouTubeClient());
    const client = createVirtualProxy(factory);
    expect(factory).not.toHaveBeenCalled();
    expect(client.listVideos('cats')).toEqual(['cats-1', 'cats-2']);
    expect(client).toBeInstanceOf(YouTubeClient);
    expect('listVideos' in client).toBe(true);
    expect(Object.keys(client)).toEqual(['calls']);
    expect(factory).toHaveBeenCalledTimes(1);
  });

  it('caches calls and evicts rejected promises (caching proxy)', async () => {
    const real = new YouTubeClient();
    const client = createCachingProxy(real, { methods: ['listVideos', 'getInfo'] });

    client.listVideos('cats');
    client.listVideos('cats');
    expect(real.calls).toBe(1);
    expect(client.listVideos).toBe(client.listVideos);

    await expect(client.getInfo('a')).resolves.toEqual({ id: 'a', token: 'token' });
    await client.getInfo('a');
    expect(real.calls).toBe(2);

    await expect(client.getInfo('bad')).rejects.toThrow();
    await expect(client.getInfo('bad')).rejects.toThrow();
    expect(real.calls).toBe(4);

    client.clearCache();
    client.listVideos('cats');
    expect(real.calls).toBe(5);
  });

  it('intercepts calls (logging proxy)', () => {
    const log: string[] = [];
    const client = createInterceptor(new YouTubeClient(), {
      before: (method, args) => log.push(`${String(method)}(${args.join()})`),
      after: (method, result) => log.push(`${String(method)} -> ${(result as string[]).length}`),
    });
    client.listVideos('dogs');
    expect(log).toEqual(['listVideos(dogs)', 'listVideos -> 2']);
  });

  it('guards access (protection proxy)', () => {
    const client = createProtectionProxy(new YouTubeClient(), (property, operation) => operation === 'get' && property !== 'calls');
    expect(client.listVideos('x')).toHaveLength(2);
    expect(() => client.calls).toThrow(AccessDeniedError);
    expect(() => {
      client.calls = 1;
    }).toThrow(/cannot set "calls"/);
  });
});
