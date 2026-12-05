import { IdeaCard } from '../types';

// Curated fascinating Wikipedia articles to mix with true random summaries
// so live Wikipedia cards are consistently high-signal and educational!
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

interface WikiSummaryResponse {
  title: string;
  extract: string;
  description?: string;
  thumbnail?: { source: string };
  content_urls?: { desktop?: { page?: string }; mobile?: { page?: string } };
  type?: string;
}

function trimToConciseSummary(text: string): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (cleaned.length <= 340) return cleaned;
  const sentences = cleaned.match(/[^.!?]+[.!?]+/g);
  if (!sentences) return cleaned.slice(0, 320).trim() + '…';
  let result = '';
  for (const s of sentences) {
    if ((result + s).length > 340 && result.length > 100) break;
    result += s;
  }
  return result.trim() || cleaned.slice(0, 320).trim() + '…';
}

export async function fetchLiveWikipediaCard(seenIds: Set<string>): Promise<IdeaCard | null> {
  // 65% chance to pull from our curated fascinating concepts list, 35% true random Wikipedia discovery
  const useCuratedList = Math.random() < 0.65;
  const endpoint = useCuratedList
    ? `https://en.wikipedia.org/api/rest_v1/page/summary/${
        FASCINATING_WIKI_TITLES[Math.floor(Math.random() * FASCINATING_WIKI_TITLES.length)]
      }`
    : 'https://en.wikipedia.org/api/rest_v1/page/random/summary';

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5500);
    const res = await fetch(endpoint, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    clearTimeout(timer);

    if (!res.ok) return null;
    const data: WikiSummaryResponse = await res.json();

    if (!data.extract || data.extract.length < 70 || data.type === 'disambiguation') {
      return null;
    }

    const id = `wiki-${data.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
    if (seenIds.has(id)) return null;

    const body = trimToConciseSummary(data.extract);
    const takeaway = data.description
      ? `Concept in a nutshell: ${data.description.charAt(0).toUpperCase() + data.description.slice(1)}.`
      : 'Tap "Read full article" below whenever a concept sparks your curiosity.';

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

export async function fetchLiveQuoteCard(seenIds: Set<string>): Promise<IdeaCard | null> {
  const reflectionPrompts = [
    'Pause for 5 seconds: how does this apply to one situation you are facing today?',
    'Save this to your Stash if you want to be reminded of it next week.',
    'Turn inspiration into action: what is one tiny step this quote nudges you to take?',
    'Share this with someone who might need a spark of encouragement today.',
  ];

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const res = await fetch('https://dummyjson.com/quotes/random', {
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (res.ok) {
      const data: { id: number; quote: string; author: string } = await res.json();
      const id = `quote-live-${data.id}`;
      if (!seenIds.has(id) && data.quote && data.author) {
        return {
          id,
          topic: 'quotes',
          title: `“${data.quote}”`,
          body: `A timeless reminder from ${data.author}. Great quotes aren’t meant to be skimmed—they’re meant to interrupt autopilot and reset your perspective.`,
          takeaway: reflectionPrompts[Math.floor(Math.random() * reflectionPrompts.length)],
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
  const pickIdx = Math.floor(Math.random() * unused.length);
  const pick = unused[pickIdx];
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
