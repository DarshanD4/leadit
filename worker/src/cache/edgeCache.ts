interface MemoryEntry<T> {
  value: T;
  expiresAt: number;
}

const memoryCache = new Map<string, MemoryEntry<unknown>>();
const MAX_MEMORY_ENTRIES = 250;

function getEdgeCache(): Cache | null {
  try {
    if (typeof caches !== 'undefined' && 'default' in caches) {
      return (caches as unknown as { default: Cache }).default;
    }
  } catch {
    // Ignore when Cache API is unavailable
  }
  return null;
}

function cacheUrlForKey(key: string): string {
  return `https://leadit-cache.internal/${encodeURIComponent(key)}`;
}

export async function getCachedValue<T>(key: string): Promise<T | null> {
  const now = Date.now();
  const mem = memoryCache.get(key);
  if (mem) {
    if (mem.expiresAt > now) {
      return mem.value as T;
    }
    memoryCache.delete(key);
  }

  const edge = getEdgeCache();
  if (!edge) return null;

  try {
    const match = await edge.match(cacheUrlForKey(key));
    if (!match) return null;
    const data = (await match.json()) as T;
    memoryCache.set(key, { value: data, expiresAt: now + 60_000 });
    return data;
  } catch {
    return null;
  }
}

export async function setCachedValue<T>(
  key: string,
  value: T,
  ttlSeconds: number
): Promise<void> {
  if (memoryCache.size >= MAX_MEMORY_ENTRIES) {
    const oldestKey = memoryCache.keys().next().value;
    if (oldestKey) memoryCache.delete(oldestKey);
  }

  memoryCache.set(key, {
    value,
    expiresAt: Date.now() + ttlSeconds * 1000,
  });

  const edge = getEdgeCache();
  if (!edge) return;

  try {
    const response = new Response(JSON.stringify(value), {
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': `public, max-age=${ttlSeconds}`,
      },
    });
    await edge.put(cacheUrlForKey(key), response);
  } catch {
    // Cache write is best-effort
  }
}
