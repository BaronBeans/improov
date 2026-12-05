// Netlify Function v2: Curated & Custom RSS-to-Improov-Cards aggregator
// Serves at /api/rss-feeds with 4-hour Netlify Edge CDN caching.

const CURATED_FEEDS = [
  { name: 'Farnam Street', url: 'https://fs.blog/feed/', topic: 'mental-models' },
  { name: 'Aeon Essays', url: 'https://aeon.co/feed.rss', topic: 'stoicism' },
  { name: 'Psyche', url: 'https://psyche.co/feed', topic: 'psychology' },
  { name: 'Quanta Magazine', url: 'https://www.quantamagazine.org/feed/', topic: 'science' },
  { name: 'The Marginalian', url: 'https://www.themarginalian.org/feed/', topic: 'creativity' },
  { name: 'Ness Labs', url: 'https://nesslabs.com/feed', topic: 'productivity' },
  { name: 'James Clear', url: 'https://jamesclear.com/feed', topic: 'productivity' },
  { name: 'Wait But Why', url: 'https://waitbutwhy.com/feed', topic: 'essays' },
];

function isSafePublicHttpsUrl(raw) {
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== 'https:') return false;
    const host = u.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host.endsWith('.local') ||
      /^127\.|^10\.|^192\.168\.|^169\.254\.|^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
      host === '::1'
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function decodeEntities(str) {
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#8217;|&#x2019;/g, '’')
    .replace(/&#8216;|&#x2018;/g, '‘')
    .replace(/&#8220;|&#x201c;/g, '“')
    .replace(/&#8221;|&#x201d;/g, '”')
    .replace(/&#8211;|&#x2013;/g, '–')
    .replace(/&#8212;|&#x2014;/g, '—')
    .replace(/&#8230;|&#x2026;/g, '…')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractTag(block, tagName) {
  const re = new RegExp(`<${tagName}[^>]*>([\\s\\S]*?)<\\/${tagName}>`, 'i');
  const m = block.match(re);
  return m ? decodeEntities(m[1]) : '';
}

function extractImage(block) {
  const media =
    block.match(/<media:content[^>]+url=["']([^"']+)["']/i) ||
    block.match(/<media:thumbnail[^>]+url=["']([^"']+)["']/i) ||
    block.match(/<enclosure[^>]+type=["']image\/[^"']+["'][^>]+url=["']([^"']+)["']/i) ||
    block.match(/<img[^>]+src=["'](https:\/\/[^"']+)["']/i);
  return media ? media[1] : undefined;
}

function trimSummary(text, maxLen = 320) {
  if (!text) return '';
  if (text.length <= maxLen) return text;
  const sentences = text.match(/[^.!?]+[.!?]+/g);
  if (!sentences) return text.slice(0, maxLen - 15).trim() + '…';
  let out = '';
  for (const s of sentences) {
    if ((out + s).length > maxLen && out.length > 80) break;
    out += s;
  }
  return out.trim() || text.slice(0, maxLen - 15).trim() + '…';
}

function parseFeedXml(xml, feedMeta) {
  const cards = [];
  const isAtom = /<entry[\s>]/i.test(xml) && !/<item[\s>]/i.test(xml);
  const blocks = isAtom
    ? xml.match(/<entry[\s>][\s\S]*?<\/entry>/gi) || []
    : xml.match(/<item[\s>][\s\S]*?<\/item>/gi) || [];

  for (const block of blocks.slice(0, 3)) {
    const title = extractTag(block, 'title');
    if (!title || title.length < 8) continue;

    let link = extractTag(block, 'link');
    if (!link) {
      const atomLink = block.match(/<link[^>]+href=["']([^"']+)["']/i);
      if (atomLink) link = atomLink[1];
    }

    const rawDesc =
      extractTag(block, 'description') ||
      extractTag(block, 'summary') ||
      extractTag(block, 'content:encoded') ||
      extractTag(block, 'content');

    const body = trimSummary(rawDesc, 320);
    if (!body || body.length < 40) continue;

    const author =
      extractTag(block, 'dc:creator') ||
      extractTag(block, 'author') ||
      feedMeta.name;

    const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48);
    const id = `rss-${feedMeta.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${slug}`;

    cards.push({
      id,
      topic: feedMeta.topic || 'essays',
      title,
      body,
      takeaway: `Fresh from ${feedMeta.name}. Tap "Read" below to explore the full piece or Stash it for later.`,
      author: author.slice(0, 60),
      sourceTitle: `${feedMeta.name} (RSS)`,
      sourceUrl: link || undefined,
      sourceType: 'rss',
      readTimeSec: Math.max(15, Math.round(body.split(' ').length / 3.5)),
      imageUrl: extractImage(block),
      createdAt: Date.now(),
    });
  }

  return cards;
}

async function fetchOneFeed(feedMeta) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(feedMeta.url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'ImproovPWA/1.0 (+https://github.com/BaronBeans/improov)',
        Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml',
      },
    });
    if (!res.ok) return [];
    const xml = await res.text();
    return parseFeedXml(xml, feedMeta);
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

export default async (req) => {
  const url = new URL(req.url);
  const customParam = url.searchParams.get('custom') || '';

  // Pick 4 random curated feeds per request for variety + fast response
  const shuffledCurated = [...CURATED_FEEDS].sort(() => Math.random() - 0.5).slice(0, 4);

  const customFeeds = customParam
    .split(',')
    .map((s) => s.trim())
    .filter(isSafePublicHttpsUrl)
    .slice(0, 5)
    .map((feedUrl) => {
      let host = 'Custom Blog';
      try {
        host = new URL(feedUrl).hostname.replace(/^www\./, '');
      } catch {
        // ignore
      }
      return { name: host, url: feedUrl, topic: 'essays' };
    });

  const allTargets = [...customFeeds, ...shuffledCurated];
  const results = await Promise.all(allTargets.map(fetchOneFeed));
  const cards = results.flat().sort(() => Math.random() - 0.5).slice(0, 15);

  return new Response(
    JSON.stringify({
      count: cards.length,
      fetchedAt: new Date().toISOString(),
      cards,
    }),
    {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, max-age=300',
        'Netlify-CDN-Cache-Control':
          customFeeds.length > 0
            ? 'public, max-age=0, s-maxage=900'
            : 'public, max-age=0, s-maxage=14400, stale-while-revalidate=86400',
      },
    }
  );
};

export const config = {
  path: '/api/rss-feeds',
};
