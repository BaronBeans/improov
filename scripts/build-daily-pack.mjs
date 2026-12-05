#!/usr/bin/env node
/**
 * Daily Morning Pack generator for Improov (#3).
 * Fetches fresh daily items from Wikimedia Featured, Curated RSS blogs, and Hacker News,
 * distills them into Deepstash-style micro-learning cards (using Gemini Flash if
 * GEMINI_API_KEY is set, or zero-cost extractive summarization otherwise), and writes
 * public/daily-pack.json.
 */

import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT_PATH = resolve(__dirname, '..', 'public', 'daily-pack.json');

const RSS_SOURCES = [
  { name: 'Farnam Street', url: 'https://fs.blog/feed/' },
  { name: 'Aeon Essays', url: 'https://aeon.co/feed.rss' },
  { name: 'Psyche', url: 'https://psyche.co/feed' },
  { name: 'Quanta Magazine', url: 'https://www.quantamagazine.org/feed/' },
  { name: 'The Marginalian', url: 'https://www.themarginalian.org/feed/' },
  { name: 'Ness Labs', url: 'https://nesslabs.com/feed' },
];

const UA = 'ImproovDailyPackBot/1.0 (+https://github.com/BaronBeans/improov)';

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

function extractTag(block, tag) {
  const m = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'));
  return m ? decodeEntities(m[1]) : '';
}

function extractImage(block) {
  const m =
    block.match(/<media:content[^>]+url=["']([^"']+)["']/i) ||
    block.match(/<media:thumbnail[^>]+url=["']([^"']+)["']/i) ||
    block.match(/<img[^>]+src=["'](https:\/\/[^"']+)["']/i);
  return m ? m[1] : undefined;
}

function splitSentences(text) {
  return (text.match(/[^.!?]+[.!?]+/g) || [text])
    .map((s) => s.trim())
    .filter((s) => s.length > 20);
}

function extractiveDistill(raw) {
  const sentences = splitSentences(raw.rawText);
  const body = sentences.slice(0, 2).join(' ').slice(0, 320).trim() || raw.rawText.slice(0, 280);
  const bullets =
    sentences.length >= 4
      ? sentences.slice(2, 4).map((s) => s.slice(0, 140).trim())
      : undefined;
  const takeaway =
    raw.hint ||
    `Distilled from ${raw.sourceTitle}. Tap "Read" to dive into the original piece.`;

  return {
    body,
    bullets,
    takeaway,
  };
}

async function geminiDistill(raw, apiKey) {
  const prompt = `You are distilling an educational article into a Deepstash-style micro-learning card.
Return ONLY valid JSON with keys: "body" (2 crisp sentences, max 260 chars), "bullets" (array of 2 short actionable or insightful bullet points, each max 110 chars), "takeaway" (1 punchy memorable line, max 130 chars).

Title: ${raw.title}
Source: ${raw.sourceTitle}
Excerpt: ${raw.rawText.slice(0, 1200)}`;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.4,
          },
        }),
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) return null;
    const parsed = JSON.parse(text);
    if (typeof parsed.body === 'string' && typeof parsed.takeaway === 'string') {
      return {
        body: parsed.body.slice(0, 340),
        bullets: Array.isArray(parsed.bullets)
          ? parsed.bullets.slice(0, 3).map((b) => String(b).slice(0, 150))
          : undefined,
        takeaway: parsed.takeaway.slice(0, 180),
      };
    }
    return null;
  } catch {
    return null;
  }
}

async function fetchWithTimeout(url, ms = 8000) {
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { signal: controller.signal, headers: { 'User-Agent': UA } });
  } finally {
    clearTimeout(t);
  }
}

async function collectWikimediaDaily(dateStr) {
  const [yyyy, mm, dd] = dateStr.split('-');
  const items = [];
  try {
    const res = await fetchWithTimeout(
      `https://en.wikipedia.org/api/rest_v1/feed/featured/${yyyy}/${mm}/${dd}`
    );
    if (!res.ok) return items;
    const data = await res.json();

    if (data.tfa?.extract) {
      items.push({
        id: `mp-${dateStr}-tfa`,
        title: data.tfa.title,
        rawText: data.tfa.extract,
        hint: data.tfa.description
          ? `Today's Featured Knowledge: ${data.tfa.description}.`
          : undefined,
        author: 'Wikipedia Featured',
        sourceTitle: `Morning Pack · Wikimedia (${dateStr})`,
        sourceUrl: data.tfa.content_urls?.mobile?.page || data.tfa.content_urls?.desktop?.page,
        imageUrl: data.tfa.thumbnail?.source,
      });
    }

    if (Array.isArray(data.onthisday) && data.onthisday.length > 0) {
      const ev = data.onthisday.find((e) => e.text && e.pages?.[0]?.extract);
      if (ev) {
        const p = ev.pages[0];
        items.push({
          id: `mp-${dateStr}-otd-${ev.year}`,
          title: `On This Day (${ev.year}): ${p.title}`,
          rawText: `${ev.text}. ${p.extract}`,
          hint: `A defining moment from ${ev.year} on today's date.`,
          author: 'Wikimedia On This Day',
          sourceTitle: `Morning Pack · History (${mm}/${dd})`,
          sourceUrl: p.content_urls?.mobile?.page || p.content_urls?.desktop?.page,
          imageUrl: p.thumbnail?.source,
        });
      }
    }
  } catch (err) {
    console.warn('Wikimedia daily fetch skipped:', err?.message || err);
  }
  return items;
}

async function collectRssItems(dateStr) {
  const items = [];
  for (const src of RSS_SOURCES) {
    try {
      const res = await fetchWithTimeout(src.url, 7000);
      if (!res.ok) continue;
      const xml = await res.text();
      const isAtom = /<entry[\s>]/i.test(xml) && !/<item[\s>]/i.test(xml);
      const blocks = isAtom
        ? xml.match(/<entry[\s>][\s\S]*?<\/entry>/gi) || []
        : xml.match(/<item[\s>][\s\S]*?<\/item>/gi) || [];
      const first = blocks[0];
      if (!first) continue;

      const title = extractTag(first, 'title');
      let link = extractTag(first, 'link');
      if (!link) {
        const m = first.match(/<link[^>]+href=["']([^"']+)["']/i);
        if (m) link = m[1];
      }
      const rawText =
        extractTag(first, 'description') ||
        extractTag(first, 'summary') ||
        extractTag(first, 'content:encoded') ||
        extractTag(first, 'content');

      if (!title || !rawText || rawText.length < 60) continue;

      const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 36);
      items.push({
        id: `mp-${dateStr}-rss-${slug}`,
        title,
        rawText,
        author: extractTag(first, 'dc:creator') || src.name,
        sourceTitle: `Morning Pack · ${src.name}`,
        sourceUrl: link || undefined,
        imageUrl: extractImage(first),
      });
    } catch {
      // Skip unreachable feed cleanly
    }
  }
  return items;
}

async function collectHnItems(dateStr) {
  const items = [];
  try {
    const res = await fetchWithTimeout(
      'https://hn.algolia.com/api/v1/search?tags=front_page&hitsPerPage=10'
    );
    if (!res.ok) return items;
    const data = await res.json();
    const good = (data.hits || [])
      .filter((h) => h.title && h.url && (h.points || 0) >= 80 && !/^(Show|Ask) HN/i.test(h.title))
      .slice(0, 2);

    for (const h of good) {
      let host = 'web';
      try {
        host = new URL(h.url).hostname.replace(/^www\./, '');
      } catch {
        // ignore
      }
      items.push({
        id: `mp-${dateStr}-hn-${h.objectID}`,
        title: h.title,
        rawText: `A standout essay from ${host} currently resonating on Hacker News with ${h.points} points and ${h.num_comments || 0} community reflections. Worth a focused 3-minute read to expand your mental toolkit.`,
        hint: `Explore the original piece on ${host} or Stash it for your next deep-work break.`,
        author: h.author || host,
        sourceTitle: `Morning Pack · HN (${host})`,
        sourceUrl: h.url,
      });
    }
  } catch {
    // ignore
  }
  return items;
}

async function main() {
  const today = new Date().toISOString().slice(0, 10);
  const apiKey = process.env.GEMINI_API_KEY || '';
  const usedGemini = Boolean(apiKey);

  const [wikiItems, rssItems, hnItems] = await Promise.all([
    collectWikimediaDaily(today),
    collectRssItems(today),
    collectHnItems(today),
  ]);

  const rawPool = [...wikiItems, ...rssItems.slice(0, 5), ...hnItems].slice(0, 8);
  const cards = [];

  for (const raw of rawPool) {
    const distilled =
      (apiKey ? await geminiDistill(raw, apiKey) : null) || extractiveDistill(raw);

    const words = `${raw.title} ${distilled.body} ${distilled.takeaway}`.split(/\s+/).length;
    cards.push({
      id: raw.id,
      topic: 'daily-pack',
      title: raw.title,
      body: distilled.body,
      ...(distilled.bullets && distilled.bullets.length > 0
        ? { bullets: distilled.bullets }
        : {}),
      takeaway: distilled.takeaway,
      author: raw.author,
      sourceTitle: raw.sourceTitle,
      sourceUrl: raw.sourceUrl,
      sourceType: 'morning-pack',
      readTimeSec: Math.max(15, Math.round(words / 3.5)),
      ...(raw.imageUrl ? { imageUrl: raw.imageUrl } : {}),
      createdAt: Date.now(),
    });
  }

  if (cards.length === 0) {
    console.log('No live items collected today; keeping existing daily-pack.json if present.');
    return;
  }

  const payload = {
    date: today,
    generatedAt: new Date().toISOString(),
    generator: usedGemini ? 'gemini' : 'extractive',
    cards,
  };

  await mkdir(dirname(OUT_PATH), { recursive: true });
  await writeFile(OUT_PATH, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  console.log(`Wrote ${cards.length} Morning Pack cards for ${today} (${payload.generator}).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
