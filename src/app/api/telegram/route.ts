import { NextRequest, NextResponse } from 'next/server';
import { isAiCrawlerUserAgent } from '@/lib/dataShield';
import {
  parseTelegramChannelHtml,
  sanitizeTelegramBeforeParam,
  TELEGRAM_CHANNEL_USERNAME,
  type TelegramFeedPayload,
} from '@/lib/telegramParser';
import { extractFirestoreTelegramChannel } from '@/lib/adminAccess';
import { sanitizeTelegramUsername } from '@/lib/portfolioSchema';
import { readPortfolioRecord } from '@/lib/portfolioStore';
import firebaseConfig from '../../../../firebase-applet-config.json';

export const dynamic = 'force-dynamic';

const CHANNEL_CACHE_TTL_MS = 60_000;
const FEED_CACHE_TTL_MS = 120_000;

let cachedChannelName: { value: string; expiresAt: number } | null = null;
const feedCache = new Map<string, { payload: TelegramFeedPayload; expiresAt: number }>();
const inflightFeeds = new Map<string, Promise<TelegramFeedPayload>>();

const SECURITY_HEADERS: Record<string, string> = {
  'Cache-Control': 'public, max-age=60, s-maxage=120, stale-while-revalidate=300',
  'X-Content-Type-Options': 'nosniff',
  'X-Robots-Tag': 'noai, noimageai, noindex, nofollow, noarchive, nosnippet',
  'TDM-Reservation': '1',
};

async function resolveConfiguredTelegramChannel(): Promise<string> {
  const now = Date.now();
  if (cachedChannelName && cachedChannelName.expiresAt > now) {
    return cachedChannelName.value;
  }

  let resolved = TELEGRAM_CHANNEL_USERNAME;

  if (!firebaseConfig.projectId || firebaseConfig.projectId.includes('mock')) {
    const { data } = readPortfolioRecord();
    resolved =
      sanitizeTelegramUsername(data.BLOG_SETTINGS?.telegramChannel) ??
      TELEGRAM_CHANNEL_USERNAME;
  } else {
    try {
      const restUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
        firebaseConfig.projectId
      )}/databases/${encodeURIComponent(
        firebaseConfig.firestoreDatabaseId
      )}/documents/portfolio/published`;

      const res = await fetch(restUrl, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        cache: 'no-store',
        signal: AbortSignal.timeout(1500),
      });
      if (res.ok) {
        const json = await res.json();
        resolved = extractFirestoreTelegramChannel(json) ?? TELEGRAM_CHANNEL_USERNAME;
      }
    } catch {
      resolved = TELEGRAM_CHANNEL_USERNAME;
    }
  }

  cachedChannelName = { value: resolved, expiresAt: Date.now() + CHANNEL_CACHE_TTL_MS };
  return resolved;
}

export async function GET(req: NextRequest) {
  const userAgent = req.headers.get('user-agent') ?? '';
  if (isAiCrawlerUserAgent(userAgent)) {
    return NextResponse.json(
      { error: 'Access restricted.' },
      { status: 403, headers: SECURITY_HEADERS }
    );
  }

  const rawBefore = req.nextUrl.searchParams.get('before');
  const safeBefore = sanitizeTelegramBeforeParam(rawBefore);
  if (rawBefore && !safeBefore) {
    return NextResponse.json(
      { error: 'Invalid pagination parameter.' },
      { status: 400, headers: SECURITY_HEADERS }
    );
  }

  const configuredChannel = await resolveConfiguredTelegramChannel();
  const cacheKey = `${configuredChannel}:${safeBefore ?? 'latest'}`;
  const now = Date.now();

  const cached = feedCache.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    return NextResponse.json(cached.payload, {
      status: 200,
      headers: SECURITY_HEADERS,
    });
  }

  // Strictly locked to the allowlisted Telegram public channel endpoint (no SSRF surface)
  const channelWebUrl = `https://t.me/s/${configuredChannel}`;
  const upstreamUrl = safeBefore
    ? `${channelWebUrl}?before=${safeBefore}`
    : channelWebUrl;

  try {
    let pending = inflightFeeds.get(cacheKey);
    if (!pending) {
      pending = (async () => {
        const response = await fetch(upstreamUrl, {
          method: 'GET',
          headers: {
            'User-Agent':
              'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
            Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
            'Accept-Language': 'en-US,en;q=0.9',
          },
          cache: 'no-store',
          signal: AbortSignal.timeout(6000),
        });

        if (!response.ok) {
          throw new Error(`Telegram channel responded with status ${response.status}.`);
        }

        const html = await response.text();
        const payload = parseTelegramChannelHtml(html);

        if (feedCache.size > 24) {
          feedCache.clear();
        }
        feedCache.set(cacheKey, {
          payload,
          expiresAt: Date.now() + FEED_CACHE_TTL_MS,
        });
        return payload;
      })().finally(() => {
        inflightFeeds.delete(cacheKey);
      });
      inflightFeeds.set(cacheKey, pending);
    }

    const payload = await pending;
    return NextResponse.json(payload, {
      status: 200,
      headers: SECURITY_HEADERS,
    });
  } catch {
    if (cached) {
      return NextResponse.json(cached.payload, {
        status: 200,
        headers: SECURITY_HEADERS,
      });
    }
    return NextResponse.json(
      { error: 'Unable to reach Telegram channel right now. Please try again shortly.' },
      { status: 502, headers: SECURITY_HEADERS }
    );
  }
}
