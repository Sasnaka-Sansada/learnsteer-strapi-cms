import Redis from 'ioredis';

/**
 * Dual-mode caching layer for Strapi DB reads.
 * - Uses Redis when `REDIS_URL` is configured and reachable.
 * - Automatically falls back to an in-memory TTL + LRU cache otherwise.
 */

interface MemoryEntry {
  value: string;
  expiresAt: number;
}

const MAX_MEMORY_ENTRIES = 500;
const memoryCache = new Map<string, MemoryEntry>();

let redisClient: Redis | null = null;
let redisReady = false;
let redisInitAttempted = false;

function getRedis(): Redis | null {
  const url = process.env.REDIS_URL?.trim();
  if (!url) return null;

  if (!redisInitAttempted) {
    redisInitAttempted = true;
    try {
      redisClient = new Redis(url, {
        maxRetriesPerRequest: 1,
        enableOfflineQueue: false,
        lazyConnect: false,
        retryStrategy(times) {
          if (times > 5) return null; // stop retrying after 5 attempts; use memory fallback
          return Math.min(times * 500, 3000);
        },
      });

      redisClient.on('ready', () => {
        redisReady = true;
      });
      redisClient.on('error', () => {
        redisReady = false;
      });
      redisClient.on('close', () => {
        redisReady = false;
      });
    } catch {
      redisClient = null;
      redisReady = false;
    }
  }

  return redisReady && redisClient ? redisClient : null;
}

function memoryGet(key: string): string | null {
  const entry = memoryCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    memoryCache.delete(key);
    return null;
  }
  // Refresh LRU position
  memoryCache.delete(key);
  memoryCache.set(key, entry);
  return entry.value;
}

function memorySet(key: string, value: string, ttlSeconds: number): void {
  if (memoryCache.has(key)) {
    memoryCache.delete(key);
  } else if (memoryCache.size >= MAX_MEMORY_ENTRIES) {
    const oldestKey = memoryCache.keys().next().value;
    if (oldestKey !== undefined) memoryCache.delete(oldestKey);
  }
  memoryCache.set(key, {
    value,
    expiresAt: Date.now() + ttlSeconds * 1000,
  });
}

export async function cacheGet<T>(key: string): Promise<T | null> {
  const redis = getRedis();
  if (redis) {
    try {
      const raw = await redis.get(key);
      if (raw !== null) return JSON.parse(raw) as T;
    } catch {
      // fall back to memory cache
    }
  }
  const raw = memoryGet(key);
  if (raw === null) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    memoryCache.delete(key);
    return null;
  }
}

export async function cacheSet(key: string, value: unknown, ttlSeconds = 60): Promise<void> {
  let serialized: string;
  try {
    serialized = JSON.stringify(value);
  } catch {
    return;
  }

  memorySet(key, serialized, ttlSeconds);

  const redis = getRedis();
  if (redis) {
    try {
      await redis.set(key, serialized, 'EX', ttlSeconds);
    } catch {
      // ignore redis write errors; memory cache already populated
    }
  }
}

export async function cacheDel(...keys: string[]): Promise<void> {
  if (keys.length === 0) return;
  for (const k of keys) memoryCache.delete(k);

  const redis = getRedis();
  if (redis) {
    try {
      await redis.del(...keys);
    } catch {
      // ignore
    }
  }
}

export async function cacheInvalidatePrefix(prefix: string): Promise<void> {
  for (const k of Array.from(memoryCache.keys())) {
    if (k.startsWith(prefix)) memoryCache.delete(k);
  }

  const redis = getRedis();
  if (redis) {
    try {
      let cursor = '0';
      do {
        const [nextCursor, found] = await redis.scan(cursor, 'MATCH', `${prefix}*`, 'COUNT', 100);
        cursor = nextCursor;
        if (found.length > 0) await redis.del(...found);
      } while (cursor !== '0');
    } catch {
      // ignore
    }
  }
}

/**
 * Read-through cache wrapper for DB reads.
 */
export async function cacheWrap<T>(
  key: string,
  ttlSeconds: number,
  loader: () => Promise<T>
): Promise<T> {
  const cached = await cacheGet<T>(key);
  if (cached !== null) return cached;
  const fresh = await loader();
  await cacheSet(key, fresh, ttlSeconds);
  return fresh;
}

export const CACHE_KEYS = {
  HIERARCHY: 'cms:hierarchy',
  CONTENT_ITEMS: 'cms:content-items',
  QUIZZES: 'cms:quizzes',
  QUIZZES_SUMMARY: 'cms:quizzes-summary',
  QUIZ_PREFIX: 'cms:quiz:',
  USERS: 'cms:users',
  EMAILS: 'cms:emails',
  USER_PREFIX: 'cms:user:',
  PROFILE_PREFIX: 'cms:profile:',
} as const;

export async function invalidateCurriculumCache(): Promise<void> {
  await Promise.all([
    cacheDel(
      CACHE_KEYS.HIERARCHY,
      CACHE_KEYS.CONTENT_ITEMS,
      CACHE_KEYS.QUIZZES,
      CACHE_KEYS.QUIZZES_SUMMARY
    ),
    cacheInvalidatePrefix(CACHE_KEYS.QUIZ_PREFIX),
  ]);
}

export async function invalidateUsersCache(userId?: number): Promise<void> {
  const keys: string[] = [CACHE_KEYS.USERS];
  if (userId !== undefined) {
    keys.push(`${CACHE_KEYS.USER_PREFIX}${userId}`, `${CACHE_KEYS.PROFILE_PREFIX}${userId}`);
  }
  await cacheDel(...keys);
  if (userId === undefined) {
    await Promise.all([
      cacheInvalidatePrefix(CACHE_KEYS.USER_PREFIX),
      cacheInvalidatePrefix(CACHE_KEYS.PROFILE_PREFIX),
    ]);
  }
}
