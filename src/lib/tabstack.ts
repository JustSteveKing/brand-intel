import Tabstack from '@tabstack/sdk'
import type { BrandSnapshot, Citation } from '@/db/schema'

// Server-only client. Never import this into client components.
export const tabstack = new Tabstack({
  apiKey: process.env.TABSTACK_API_KEY,
})

export type ResearchResult = {
  report: string
  citations: Array<Citation>
}

// Shared quality guidance appended to every research prompt.
export const RESEARCH_GUIDELINES = [
  'Requirements:',
  '- Cite an authoritative source inline for every factual claim.',
  '- Prefer primary and recent sources; include dates for time-sensitive facts.',
  '- If a fact cannot be verified, state that explicitly — never speculate or invent.',
  '- Be specific and quantify where possible; avoid marketing language and filler.',
  '- Use clear markdown headings, and tables where they aid comparison.',
].join('\n')

// Turn a raw SSE event name into a human phase label for the progress UI.
const PHASE_LABELS: Record<string, string> = {
  start: 'Starting research…',
  planning: 'Planning the research…',
  searching: 'Searching the web…',
  prefetching: 'Fetching sources…',
  analyzing: 'Analyzing sources…',
  evaluating: 'Evaluating findings…',
  following: 'Following leads…',
  iteration: 'Digging deeper…',
  outlining: 'Outlining the report…',
  judging: 'Reviewing quality…',
  writing: 'Writing the report…',
}

function phaseLabel(event: string): string | null {
  // Events look like "searching:start" / "writing:end".
  const [name, edge] = event.split(':')
  if (edge && edge !== 'start') return null
  return PHASE_LABELS[name] ?? null
}

// Runs a Tabstack Research query. Streams SSE events; `onPhase` fires as the
// agent moves through phases. Returns the final `complete` payload.
export async function runResearch(
  query: string,
  mode: 'fast' | 'balanced' = 'fast',
  onPhase?: (label: string) => void,
  signal?: AbortSignal,
): Promise<ResearchResult> {
  const stream = await tabstack.agent.research({ query, mode }, { signal })

  for await (const event of stream) {
    if (event.event === 'complete') {
      const citations =
        event.data.metadata.citedPages?.map((p) => ({
          url: p.url,
          claims: p.claims,
        })) ?? []
      return { report: event.data.report, citations }
    }
    if (event.event === 'error') {
      throw new Error(
        (event.data as { message?: string })?.message ?? 'Research failed',
      )
    }
    const label = phaseLabel(event.event)
    if (label && onPhase) onPhase(label)
  }

  throw new Error('Research stream ended without a result')
}

// Legal suffixes / generic words that never appear in a brand's domain.
const BRAND_STOPWORDS = new Set([
  'ltd',
  'limited',
  'inc',
  'incorporated',
  'llc',
  'llp',
  'corp',
  'corporation',
  'co',
  'company',
  'plc',
  'gmbh',
  'ag',
  'sa',
  'nv',
  'bv',
  'group',
  'holdings',
  'the',
])

// Meaningful brand words (lowercased, suffixes stripped).
function brandWords(brand: string): Array<string> {
  return brand
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 1 && !BRAND_STOPWORDS.has(w))
}

// Find the citation most likely to be the brand's own homepage. Scores each
// cited domain's label (minus TLD/www) against the brand's words.
export function officialSite(
  brand: string,
  citations: Array<{ url: string }>,
): string | null {
  const words = brandWords(brand)
  if (words.length === 0) return null
  const core = words.join('')

  let best: { url: string; score: number } | null = null
  for (const c of citations) {
    let host: string
    try {
      host = new URL(c.url).hostname.replace(/^www\./, '').toLowerCase()
    } catch {
      continue
    }
    // Domain label without the TLD, e.g. "lilafuches.com" -> "lilafuches".
    const label = host
      .split('.')
      .slice(0, -1)
      .join('')
      .replace(/[^a-z0-9]/g, '')
    if (!label) continue

    let score = 0
    if (label.includes(core) || core.includes(label)) score += 100
    for (const w of words) if (w.length >= 4 && label.includes(w)) score += 10
    if (score > 0 && (!best || score > best.score)) best = { url: c.url, score }
  }
  return best?.url ?? null
}

const PROFILE_SCHEMA = {
  type: 'object',
  properties: {
    name: {
      type: 'string',
      description: 'Official brand/company name as written on the site',
    },
    tagline: {
      type: 'string',
      description: 'Exact slogan or tagline shown on the site',
    },
    description: {
      type: 'string',
      description: 'One or two factual sentences on what the company does',
    },
    industry: { type: 'string', description: 'Primary industry or category' },
    founded: {
      type: 'string',
      description: 'Year founded (YYYY), only if stated on the site',
    },
    headquarters: {
      type: 'string',
      description: 'HQ city and country, only if stated',
    },
    size: {
      type: 'string',
      description: 'Employee count or range, only if stated',
    },
    businessModel: {
      type: 'string',
      description:
        'How they make money (e.g. SaaS subscription, marketplace, ads)',
    },
    targetMarket: {
      type: 'string',
      description:
        'Who their customers are (e.g. SMBs, enterprises, consumers)',
    },
    funding: {
      type: 'string',
      description: 'Funding raised or ownership, only if stated',
    },
    leadership: {
      type: 'array',
      items: { type: 'string' },
      description: 'Named executives from the site, each as "Name — Role"',
    },
    products: {
      type: 'array',
      items: { type: 'string' },
      description: 'Main products or services by name',
    },
    socials: {
      type: 'array',
      items: { type: 'string' },
      description: 'Absolute social media profile URLs linked from the site',
    },
    fonts: {
      type: 'array',
      items: { type: 'string' },
      description: 'Font families used for headings and body text',
    },
    colors: {
      type: 'array',
      description:
        'Primary and accent brand colors from the design (logo, headers, buttons, links). Exclude neutral greys/whites and photo colors.',
      items: {
        type: 'object',
        properties: {
          name: {
            type: 'string',
            description: 'Optional role label, e.g. "primary", "accent"',
          },
          hex: { type: 'string', description: 'Hex code, e.g. #1a2b3c' },
        },
        required: ['hex'],
      },
    },
  },
} as const

// Deep brand profile + visual identity, extracted from the official site.
// Uses `generate.json` with full browser render so CSS-derived colors/fonts
// are visible. Best-effort: returns null on failure.
export async function extractBrandProfile(
  brand: string,
  citations: Array<{ url: string }>,
  signal?: AbortSignal,
): Promise<BrandSnapshot | null> {
  const url = officialSite(brand, citations)
  if (!url) return null
  const data = (await tabstack.generate.json(
    {
      url,
      json_schema: PROFILE_SCHEMA,
      instructions:
        'Extract a precise brand profile and visual identity strictly from this ' +
        "website's content and markup. For brand colors, report the actual " +
        'primary and accent colors used in the design (inspect the logo, headers, ' +
        'buttons, links and CSS) as hex codes — not decorative or photographic ' +
        'colors, and not neutral greys/whites. For fonts, give the families used ' +
        'for headings and body text. Only include facts explicitly supported by ' +
        'the page; omit any field you cannot verify rather than guessing.',
      effort: 'max',
    },
    { signal },
  )) as BrandSnapshot
  return { ...data, website: url }
}

// Competitive-intelligence research: a dedicated cited web report on the
// brand's competitive landscape. Best-effort: returns null on failure.
export async function runCompetitorIntel(
  brand: string,
  onPhase?: (label: string) => void,
  signal?: AbortSignal,
): Promise<ResearchResult> {
  const query = [
    `You are a competitive-intelligence analyst. Map the competitive landscape for the brand "${brand}".`,
    `Identify 3–6 genuine, named competitors (real companies/products, not generic categories).`,
    `For each competitor give: a one-line positioning, its single key differentiator, and how it compares to "${brand}" on strengths and weaknesses.`,
    `Present the head-to-head comparison as a markdown table.`,
    `Then summarize "${brand}"'s competitive advantages, its vulnerabilities, and its overall market position.`,
    RESEARCH_GUIDELINES,
  ].join('\n\n')
  return runResearch(query, 'fast', onPhase, signal)
}

// Reviews & reputation research: customer sentiment across review sites,
// social and forums. Cited markdown report.
export async function runReviewIntel(
  brand: string,
  onPhase?: (label: string) => void,
  signal?: AbortSignal,
): Promise<ResearchResult> {
  const query = [
    `You are a reputation analyst. Assess the customer reviews and public reputation of "${brand}".`,
    `Report typical ratings per platform with the platform name and approximate review counts (e.g. "Trustpilot 4.2/5 from ~1,200 reviews", "G2 4.5/5"). Cover Trustpilot, G2, Google, app stores, Reddit and social media where relevant.`,
    `Summarize the most common praise and the most common complaints as recurring themes, each with a short representative example or quote.`,
    `State the overall sentiment, how recent the feedback is, and any reputation risks or unresolved patterns.`,
    RESEARCH_GUIDELINES,
  ].join('\n\n')
  return runResearch(query, 'fast', onPhase, signal)
}
