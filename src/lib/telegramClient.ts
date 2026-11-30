import type { TelegramFeedPayload } from '@/lib/telegramParser';

const CLIENT_CACHE_TTL_MS = 120_000;

let cachedPayload: TelegramFeedPayload | null = null;
let cachedAt = 0;
let inflightPromise: Promise<TelegramFeedPayload | null> | null = null;

/**
 * Shared client-side fetcher for /api/telegram/ that deduplicates concurrent
 * callers (BlogDockItem desktop + mobile + TelegramBlogPreview) and caches
 * the feed in memory for 2 minutes.
 */
export async function fetchTelegramFeedClient(): Promise<TelegramFeedPayload | null> {
  const now = Date.now();
  if (cachedPayload && now - cachedAt < CLIENT_CACHE_TTL_MS) {
    return cachedPayload;
  }
  if (inflightPromise) {
    return inflightPromise;
  }

  inflightPromise = fetch('/api/telegram/')
    .then(async (res) => {
      if (!res.ok) return null;
      const data = (await res.json()) as TelegramFeedPayload;
      cachedPayload = data;
      cachedAt = Date.now();
      return data;
    })
    .catch(() => null)
    .finally(() => {
      inflightPromise = null;
    });

  return inflightPromise;
}

export function peekCachedTelegramFeed(): TelegramFeedPayload | null {
  if (cachedPayload && Date.now() - cachedAt < CLIENT_CACHE_TTL_MS) {
    return cachedPayload;
  }
  return null;
}
