import { describe, expect, it, vi } from 'vitest';
import { asyncSingleton, singleton } from '../../src/creational/singleton.js';

describe('Singleton', () => {
  it('creates the instance lazily, once', () => {
    const factory = vi.fn(() => ({ connection: Symbol('db') }));
    const getDatabase = singleton(factory);

    expect(getDatabase.initialized).toBe(false);
    expect(factory).not.toHaveBeenCalled();
    expect(getDatabase()).toBe(getDatabase());
    expect(factory).toHaveBeenCalledTimes(1);
    expect(getDatabase.initialized).toBe(true);
  });

  it('can be reset', () => {
    const getDatabase = singleton(() => ({}));
    const first = getDatabase();
    getDatabase.reset();
    expect(getDatabase()).not.toBe(first);
  });

  it('shares one in-flight async initialisation and retries after failure', async () => {
    let attempts = 0;
    const getClient = asyncSingleton(async () => {
      attempts++;
      if (attempts === 1) throw new Error('offline');
      return { id: attempts };
    });

    await expect(getClient()).rejects.toThrow('offline');
    expect(getClient.initialized).toBe(false);
    const [a, b] = await Promise.all([getClient(), getClient()]);
    expect(a).toBe(b);
    expect(attempts).toBe(2);
  });
});
