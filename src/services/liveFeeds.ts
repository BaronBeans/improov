import { DailyPackData, IdeaCard } from '../types';

const FASCINATING_WIKI_TITLES = [
  'Overview_effect',
  'Neuroplasticity',
  'Feynman_technique',
  'Stoicism',
  'Cognitive_bias',
  'Golden_ratio',
  'Bioluminescence',
  'Library_of_Alexandria',
  'Pale_Blue_Dot',
  'Socratic_method',
  'Emergence',
  'Circadian_rhythm',
  'Spaced_repetition',
  'Game_theory',
  'Occam%27s_razor',
  'Entropy',
  'Kintsugi',
  'Wabi-sabi',
  'Antikythera_mechanism',
  'Voyager_Golden_Record',
  'Butterfly_effect',
  'Ship_of_Theseus',
  'Allegory_of_the_cave',
  'Flow_(psychology)',
  'Placebo',
  'Synesthesia',
  'Dark_matter',
  'Mycelium',
  'Fibonacci_sequence',
  'Rosetta_Stone',
  'Turing_test',
  'Sonder',
  'Ikigai',
  'Pareto_principle',
  'Dunning%E2%80%93Kruger_effect',
  'Bystander_effect',
  'Zeigarnik_effect',
  'Confirmation_bias',
  'Sunk_cost',
  'Survivorship_bias',
];

const WIKIQUOTE_THINKERS = [
  'Marcus_Aurelius',
  'Seneca_the_Younger',
  'Epictetus',
  'Richard_Feynman',
  'Carl_Sagan',
  'Marie_Curie',
  'Albert_Einstein',
  'Leonardo_da_Vinci',
  'Maya_Angelou',
  'Aristotle',
  'Viktor_Frankl',
  'Ralph_Waldo_Emerson',
  'Henry_David_Thoreau',
  'Ada_Lovelace',
  'Alan_Turing',
];

const FALLBACK_QUOTES: Array<{ quote: string; author: string; prompt: string }> = [
  {
    quote: 'How we spend our days is, of course, how we spend our lives.',
    author: 'Annie Dillard',
    prompt: 'What is one tiny habit today that your future self will thank you for?',
  },
  {
    quote: 'Waste no more time arguing about what a good person should be. Be one.',
    author: 'Marcus Aurelius',
    prompt: 'Pick one small act of integrity or kindness you can do in the next hour.',
  },
  {
    quote: 'The best time to plant a tree was 20 years ago. The second best time is now.',
    author: 'Chinese Proverb',
    prompt: 'What project have you been postponing that you can start with 5 minutes today?',
  },
  {
    quote: 'Curiosity is the wick in the candle of learning.',
    author: 'William Arthur Ward',
    prompt: 'Follow one genuine question today instead of passively accepting the feed.',
  },
  {
    quote: 'Simplicity is about subtracting the obvious and adding the meaningful.',
    author: 'John Maeda',
    prompt: 'What is one unnecessary commitment or distraction you can subtract this week?',
  },
  {
    quote: 'You do not rise to the level of your goals. You fall to the level of your systems.',
    author: 'James Clear',
    prompt: 'Make your good habit obvious and effortless in your environment today.',
  },
];

const REFLECTION_PROMPTS = [
  'Pause for 5 seconds: how does this apply to one situation you are facing today?',
  'Save this to your Stash if you want to be reminded of it via Spaced Review.',
  'Turn inspiration into action: what is one tiny step this nudges you to take?',
  'Share this with someone who might appreciate a spark of clarity today.',
];

interface WikiSummaryResponse {
  title: string;
  normalizedtitle?: string;
  extract: string;
  description?: string;
  thumbnail?: { source: string };
  content_urls?: { desktop?: { page?: string }; mobile?: { page?: string } };
  type?: string;
}

interface WikimediaOnThisDayEvent {
  text: string;
  year: number;
  pages?: WikiSummaryResponse[];
}

interface WikimediaFeaturedResponse {
  tfa?: WikiSummaryResponse;
  mostread?: { articles?: WikiSummaryResponse[] };
  onthisday?: WikimediaOnThisDayEvent[];
}

interface HnHit {
  objectID: string;
  title?: string;
  url?: string;
  author?: string;
  points?: number;
  num_comments?: number;
}

function trimToConciseSummary(text: string, maxLen = 340): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (cleaned.length <= maxLen) return cleaned;
  const sentences = cleaned.match(/[^.!?]+[.!?]+/g);
  if (!sentences) return cleaned.slice(0, maxLen - 20).trim() + '…';
  let result = '';
  for (const s of sentences) {
    if ((result + s).length > maxLen && result.length > 90) break;
    result += s;
  }
  return result.trim() || cleaned.slice(0, maxLen - 20).trim() + '…';
}

function fetchWithTimeout(url: string, timeoutMs = 5500): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(url, {
    signal: controller.signal,
    headers: { Accept: 'application/json' },
  }).finally(() => clearTimeout(timer));
}

/**
 * #1A: Wikimedia Daily Featured Feed — automatically rotates every day with
 * Today's Featured Article, On This Day in History, and Trending Knowledge.
 */
export async function fetchWikimediaDailyCards(
  seenIds: Set<string>
): Promise<IdeaCard[]> {
  try {
    const now = new Date();
    const yyyy = now.getUTCFullYear();
    const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(now.getUTCDate()).padStart(2, '0');
    const url = `https://en.wikipedia.org/api/rest_v1/feed/featured/${yyyy}/${mm}/${dd}`;
    const res = await fetchWithTimeout(url, 6000);
    if (!res.ok) return [];

    const data: WikimediaFeaturedResponse = await res.json();
    const cards: IdeaCard[] = [];

    // 1. Today's Featured Article
    if (data.tfa?.extract && data.tfa.extract.length > 80) {
      const id = `wiki-tfa-${yyyy}-${mm}-${dd}`;
      if (!seenIds.has(id)) {
        const body = trimToConciseSummary(data.tfa.extract);
        cards.push({
          id,
          topic: 'live-wiki',
          title: data.tfa.title,
          body,
          takeaway: data.tfa.description
            ? `Today’s Featured Knowledge: ${data.tfa.description}.`
            : 'Selected as Wikipedia’s Featured Article for today—tap Read to explore deeper.',
          author: 'Wikipedia Featured',
          sourceTitle: `Featured · ${yyyy}-${mm}-${dd}`,
          sourceUrl:
            data.tfa.content_urls?.mobile?.page || data.tfa.content_urls?.desktop?.page,
          sourceType: 'wikimedia-daily',
          readTimeSec: Math.max(18, Math.round(body.split(' ').length / 3.5)),
          imageUrl: data.tfa.thumbnail?.source,
          createdAt: Date.now(),
        });
      }
    }

    // 2. Trending Educational Article (skip Main_Page / Deaths_in_*)
    // Note: "On This Day" now has its own dedicated tab via fetchOnThisDayCards().
    if (data.mostread?.articles && data.mostread.articles.length > 0) {
      const good = data.mostread.articles.filter(
        (a) =>
          a.extract &&
          a.extract.length > 100 &&
          a.type === 'standard' &&
          !/^(Main Page|Deaths in|List of)/i.test(a.title)
      );
      if (good.length > 0) {
        const pick = good[Math.floor(Math.random() * Math.min(8, good.length))];
        const id = `wiki-mostread-${pick.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
        if (!seenIds.has(id)) {
          const body = trimToConciseSummary(pick.extract);
          cards.push({
            id,
            topic: 'live-wiki',
            title: pick.title,
            body,
            takeaway: pick.description
              ? `Trending curiosity today: ${pick.description}.`
              : 'One of the most-read topics on Wikipedia today.',
            author: 'Wikipedia Most Read',
            sourceTitle: 'Trending Knowledge Today',
            sourceUrl:
              pick.content_urls?.mobile?.page || pick.content_urls?.desktop?.page,
            sourceType: 'wikimedia-daily',
            readTimeSec: Math.max(16, Math.round(body.split(' ').length / 3.5)),
            imageUrl: pick.thumbnail?.source,
            createdAt: Date.now(),
          });
        }
      }
    }

    return cards;
  } catch {
    return [];
  }
}

/**
 * #1B: Hacker News Front-Page Essays (via CORS-friendly Algolia HN API)
 */
export async function fetchHackerNewsCards(
  seenIds: Set<string>,
  limit = 2
): Promise<IdeaCard[]> {
  try {
    const res = await fetchWithTimeout(
      'https://hn.algolia.com/api/v1/search?tags=front_page&hitsPerPage=18',
      5000
    );
    if (!res.ok) return [];
    const data: { hits?: HnHit[] } = await res.json();
    const hits = (data.hits || []).filter(
      (h) =>
        h.title &&
        h.url &&
        (h.points || 0) >= 60 &&
        !/^(Show HN|Ask HN|Launch HN|Tell HN|.*\(YC )/i.test(h.title)
    );

    const shuffled = [...hits].sort(() => Math.random() - 0.5);
    const out: IdeaCard[] = [];

    for (const h of shuffled) {
      if (out.length >= limit) break;
      const id = `hn-${h.objectID}`;
      if (seenIds.has(id)) continue;

      let domain = 'web';
      try {
        domain = new URL(h.url!).hostname.replace(/^www\./, '');
      } catch {
        // ignore
      }

      out.push({
        id,
        topic: 'essays',
        title: h.title!,
        body: `Trending deep-dive from ${domain}, currently upvoted by ${
          h.points || 0
        } readers with ${
          h.num_comments || 0
        } comments on Hacker News. Great fuel for curiosity instead of mindless feeds.`,
        bullets: [
          `Source publication: ${domain}`,
          `Community signal: ${h.points || 0} points · ${h.num_comments || 0} discussion replies`,
        ],
        takeaway:
          'Tap "Read" below to skim the original essay, or Stash it to read during your next focused break.',
        author: h.author || domain,
        sourceTitle: `Hacker News · ${domain}`,
        sourceUrl: h.url,
        sourceType: 'hackernews',
        readTimeSec: 15,
        createdAt: Date.now(),
      });
    }

    return out;
  } catch {
    return [];
  }
}

/**
 * #1C: Wikiquote API — pulls genuine philosophical & scientific quotes directly from Wikiquote
 */
export async function fetchWikiquoteCard(
  seenIds: Set<string>
): Promise<IdeaCard | null> {
  try {
    const thinker =
      WIKIQUOTE_THINKERS[Math.floor(Math.random() * WIKIQUOTE_THINKERS.length)];
    const url = `https://en.wikiquote.org/w/api.php?action=parse&format=json&origin=*&prop=text&section=1&page=${thinker}`;
    const res = await fetchWithTimeout(url, 5000);
    if (!res.ok) return null;

    const data = await res.json();
    const html: string | undefined = data?.parse?.text?.['*'];
    if (!html) return null;

    // Parse top-level <li> quotes cleanly using DOMParser in the browser
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const items = Array.from(doc.querySelectorAll('ul > li'));
    const candidates: string[] = [];

    for (const li of items) {
      // Remove nested sub-lists (usually source citations)
      const clone = li.cloneNode(true) as HTMLElement;
      clone.querySelectorAll('ul, dl, sup').forEach((el) => el.remove());
      const text = (clone.textContent || '').replace(/\s+/g, ' ').trim();
      if (text.length >= 45 && text.length <= 210 && !/^(See also|Retrieved|ISBN)/i.test(text)) {
        candidates.push(text);
      }
    }

    if (candidates.length === 0) return null;
    const pick = candidates[Math.floor(Math.random() * Math.min(12, candidates.length))];
    const authorName = thinker.replace(/_/g, ' ');
    const slug = pick.slice(0, 28).toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const id = `wikiquote-${thinker.toLowerCase()}-${slug}`;
    if (seenIds.has(id)) return null;

    return {
      id,
      topic: 'quotes',
      title: `“${pick}”`,
      body: `From the collected writings and reflections of ${authorName} on Wikiquote. Sit with this idea for a few seconds before swiping on.`,
      takeaway:
        REFLECTION_PROMPTS[Math.floor(Math.random() * REFLECTION_PROMPTS.length)],
      author: authorName,
      sourceTitle: 'Wikiquote Live',
      sourceUrl: `https://en.wikiquote.org/wiki/${thinker}`,
      sourceType: 'wikiquote',
      readTimeSec: 14,
      createdAt: Date.now(),
    };
  } catch {
    return null;
  }
}

export async function fetchLiveWikipediaCard(
  seenIds: Set<string>
): Promise<IdeaCard | null> {
  const useCuratedList = Math.random() < 0.65;
  const endpoint = useCuratedList
    ? `https://en.wikipedia.org/api/rest_v1/page/summary/${
        FASCINATING_WIKI_TITLES[
          Math.floor(Math.random() * FASCINATING_WIKI_TITLES.length)
        ]
      }`
    : 'https://en.wikipedia.org/api/rest_v1/page/random/summary';

  try {
    const res = await fetchWithTimeout(endpoint, 5500);
    if (!res.ok) return null;
    const data: WikiSummaryResponse = await res.json();

    if (!data.extract || data.extract.length < 70 || data.type === 'disambiguation') {
      return null;
    }

    const id = `wiki-${data.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
    if (seenIds.has(id)) return null;

    const body = trimToConciseSummary(data.extract);
    const takeaway = data.description
      ? `Concept in a nutshell: ${
          data.description.charAt(0).toUpperCase() + data.description.slice(1)
        }.`
      : 'Tap "Read" below whenever a concept sparks your curiosity.';

    return {
      id,
      topic: 'live-wiki',
      title: data.title,
      body,
      takeaway,
      author: 'Wikipedia Contributors',
      sourceTitle: 'Wikipedia Live Discovery',
      sourceUrl: data.content_urls?.mobile?.page || data.content_urls?.desktop?.page,
      sourceType: 'wikipedia',
      readTimeSec: Math.max(15, Math.round(body.split(' ').length / 3.5)),
      imageUrl: data.thumbnail?.source,
      createdAt: Date.now(),
    };
  } catch {
    return null;
  }
}

export async function fetchLiveQuoteCard(
  seenIds: Set<string>
): Promise<IdeaCard | null> {
  // Prefer Wikiquote 60% of the time for richer philosophical depth
  if (Math.random() < 0.6) {
    const wq = await fetchWikiquoteCard(seenIds);
    if (wq) return wq;
  }

  try {
    const res = await fetchWithTimeout('https://dummyjson.com/quotes/random', 4500);
    if (res.ok) {
      const data: { id: number; quote: string; author: string } = await res.json();
      const id = `quote-live-${data.id}`;
      if (!seenIds.has(id) && data.quote && data.author) {
        return {
          id,
          topic: 'quotes',
          title: `“${data.quote}”`,
          body: `A timeless reminder from ${data.author}. Great quotes aren’t meant to be skimmed—they’re meant to interrupt autopilot and reset your perspective.`,
          takeaway:
            REFLECTION_PROMPTS[
              Math.floor(Math.random() * REFLECTION_PROMPTS.length)
            ],
          author: data.author,
          sourceTitle: 'Live Inspiration Stream',
          sourceType: 'quote',
          readTimeSec: 12,
          createdAt: Date.now(),
        };
      }
    }
  } catch {
    // Fall through to local fallback quote
  }

  const unused = FALLBACK_QUOTES.filter(
    (_, idx) => !seenIds.has(`quote-local-${idx}`)
  );
  if (unused.length === 0) return null;
  const pick = unused[Math.floor(Math.random() * unused.length)];
  const origIdx = FALLBACK_QUOTES.indexOf(pick);

  return {
    id: `quote-local-${origIdx}`,
    topic: 'quotes',
    title: `“${pick.quote}”`,
    body: `Words from ${pick.author} to trade mindless scrolling for a moment of clarity.`,
    takeaway: pick.prompt,
    author: pick.author,
    sourceTitle: 'Curated Wisdom',
    sourceType: 'quote',
    readTimeSec: 12,
    createdAt: Date.now(),
  };
}

/**
 * #2: Curated & Custom RSS Feeds via Netlify Function (/api/rss-feeds)
 * Gracefully returns [] when running on static local dev without Netlify Functions.
 */
export async function fetchRssCards(
  seenIds: Set<string>,
  customUrls: string[] = []
): Promise<IdeaCard[]> {
  try {
    const params = new URLSearchParams();
    if (customUrls.length > 0) {
      params.set('custom', customUrls.slice(0, 8).join(','));
    }
    const qs = params.toString();
    const res = await fetchWithTimeout(`/api/rss-feeds${qs ? `?${qs}` : ''}`, 6500);
    if (!res.ok) return [];
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) return [];
    const data: { cards?: IdeaCard[] } = await res.json();
    return (data.cards || []).filter((c) => c.id && !seenIds.has(c.id));
  } catch {
    return [];
  }
}

/**
 * Dedicated Wikimedia "On This Day" feed for the On This Day tab.
 * Fetches curated historical milestones for the given month/day (defaults to today)
 * and caches them in localStorage per MM-DD so it works offline too.
 */
export async function fetchOnThisDayCards(
  month?: number,
  day?: number
): Promise<IdeaCard[]> {
  const now = new Date();
  const m = month ?? now.getMonth() + 1;
  const d = day ?? now.getDate();
  const mm = String(m).padStart(2, '0');
  const dd = String(d).padStart(2, '0');
  const cacheKey = `improov_otd_${mm}_${dd}`;

  // Try live fetch first; fall back to localStorage cache if offline
  try {
    const url = `https://en.wikipedia.org/api/rest_v1/feed/onthisday/selected/${mm}/${dd}`;
    const res = await fetchWithTimeout(url, 6500);
    if (res.ok) {
      const data: { selected?: WikimediaOnThisDayEvent[] } = await res.json();
      const events = (data.selected || []).filter(
        (ev) => ev.text && ev.text.length > 35 && ev.pages && ev.pages.length > 0
      );

      const dateLabel = new Date(2000, m - 1, d).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      });

      const cards: IdeaCard[] = events.slice(0, 18).map((ev, idx) => {
        const page = ev.pages![0];
        const yearLabel = ev.year < 0 ? `${Math.abs(ev.year)} BC` : String(ev.year);
        const extraContext = page?.extract
          ? ` ${trimToConciseSummary(page.extract, 200)}`
          : '';
        const body = `${ev.text}.${extraContext}`.replace(/\.\./g, '.').trim();
        const takeaway = page?.description
          ? `${yearLabel} · ${
              page.description.charAt(0).toUpperCase() + page.description.slice(1)
            }.`
          : `Occurred on ${dateLabel}, ${yearLabel}. Zooming out across centuries puts today in perspective.`;

        return {
          id: `otd-${mm}-${dd}-${ev.year}-${idx}`,
          topic: 'history',
          title: `${yearLabel}: ${page?.title || 'Historical Milestone'}`,
          body,
          takeaway,
          author: 'Wikimedia On This Day',
          sourceTitle: `On This Day · ${dateLabel}, ${yearLabel}`,
          sourceUrl:
            page?.content_urls?.mobile?.page || page?.content_urls?.desktop?.page,
          sourceType: 'wikimedia-daily',
          readTimeSec: Math.max(15, Math.round(body.split(' ').length / 3.5)),
          imageUrl: page?.thumbnail?.source,
          createdAt: Date.now(),
        };
      });

      if (cards.length > 0) {
        try {
          localStorage.setItem(cacheKey, JSON.stringify(cards));
        } catch {
          // ignore quota errors
        }
        return cards;
      }
    }
  } catch {
    // Fall through to cached copy
  }

  try {
    const cached = localStorage.getItem(cacheKey);
    if (cached) {
      const parsed = JSON.parse(cached) as IdeaCard[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore
  }

  return [];
}

/**
 * #3: Daily Morning Pack generated by GitHub Actions (public/daily-pack.json)
 */
export async function fetchMorningPack(): Promise<DailyPackData | null> {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const res = await fetchWithTimeout(`/daily-pack.json?d=${today}`, 4500);
    if (!res.ok) return null;
    const data: DailyPackData = await res.json();
    if (!data || !Array.isArray(data.cards) || data.cards.length === 0) return null;
    return data;
  } catch {
    return null;
  }
}
