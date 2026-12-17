export interface CacheStore {
  get(key: string): Promise<any | null>;
  set(key: string, value: any, ttl?: number): Promise<void>;
  forget(key: string): Promise<void>;
  flush(): Promise<void>;
}

export interface CacheOptions {
  defaultTtl?: number;
}

export class MemoryStore implements CacheStore {
  private data = new Map<string, { value: any; expiry: number }>();

  async get(key: string): Promise<any | null> {
    const entry = this.data.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiry) {
      this.data.delete(key);
      return null;
    }
    return entry.value;
  }

  async set(key: string, value: any, ttl = 3600): Promise<void> {
    this.data.set(key, { value, expiry: Date.now() + ttl * 1000 });
  }

  async forget(key: string): Promise<void> {
    this.data.delete(key);
  }

  async flush(): Promise<void> {
    this.data.clear();
  }
}

export class CacheManager {
  private store: CacheStore;
  private defaultTtl: number;

  constructor(store: CacheStore, options: CacheOptions = {}) {
    this.store = store;
    this.defaultTtl = options.defaultTtl ?? 3600;
  }

  async get(key: string): Promise<any | null> {
    return this.store.get(key);
  }

  async set(key: string, value: any, ttl?: number): Promise<void> {
    await this.store.set(key, value, ttl ?? this.defaultTtl);
  }

  async forget(key: string): Promise<void> {
    await this.store.forget(key);
  }

  async flush(): Promise<void> {
    await this.store.flush();
  }

  async remember<T>(key: string, ttl: number, fn: () => Promise<T>): Promise<T> {
    const cached = await this.get(key);
    if (cached !== null) return cached as T;
    const value = await fn();
    await this.set(key, value, ttl);
    return value;
  }
}

