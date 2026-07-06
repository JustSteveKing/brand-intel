import { createServerFn } from '@tanstack/react-start'
import { and, desc, eq, like, or } from 'drizzle-orm'
import { db } from '@/db'
import { researchReport } from '@/db/schema'
import type {
  Citation,
  SectionKey,
  SectionState,
  Sections,
  TrustScore,
} from '@/db/schema'
import {
  RESEARCH_GUIDELINES,
  extractBrandProfile,
  runCompetitorIntel,
  runResearch,
  runReviewIntel,
} from '@/lib/tabstack'

type DeepSection = 'profile' | 'competitor' | 'reviews'
type Analyses = Record<DeepSection, boolean>

// In-memory registry of abortable in-flight sections, keyed `${reportId}:${section}`.
// Works because dev/prod run a single long-lived Nitro process.
const running = new Map<string, AbortController>()
const jobKey = (id: string, section: DeepSection) => `${id}:${section}`

// Heuristic trust signal from the report text + source diversity. Not a verdict.
const RISK_TERMS = [
  'scam',
  'fraud',
  'lawsuit',
  'sued',
  'controversy',
  'complaint',
  'data breach',
  'bankrupt',
  'fined',
  'investigation',
  'scandal',
  'layoffs',
]
const POSITIVE_TERMS = [
  'award',
  'funding',
  'series a',
  'series b',
  'profitable',
  'established',
  'acquired',
  'partnership',
  'certified',
  'trusted',
]

function computeTrust(report: string, citations: Array<Citation>): TrustScore {
  const text = report.toLowerCase()
  const domains = new Set(
    citations
      .map((c) => {
        try {
          return new URL(c.url).hostname.replace(/^www\./, '')
        } catch {
          return ''
        }
      })
      .filter(Boolean),
  )
  const negatives = RISK_TERMS.filter((t) => text.includes(t))
  const positives = POSITIVE_TERMS.filter((t) => text.includes(t))

  let score = 55
  score += Math.min(domains.size, 8) * 3 // independent corroboration
  score += Math.min(positives.length, 5) * 3
  score -= negatives.length * 9
  score = Math.max(5, Math.min(95, score))

  return {
    score,
    positives: positives.slice(0, 6),
    negatives: negatives.slice(0, 6),
  }
}

// Compose a brand due-diligence prompt from the brand + the user's angle.
function buildQuery(brand: string, angle: string) {
  return [
    `You are a brand due-diligence analyst. Produce a factual, well-structured due-diligence and brand-awareness report on the brand "${brand}".`,
    `If more than one entity shares this name, focus on the most prominent commercial brand and note the ambiguity.`,
    angle.trim()
      ? `Prioritize this angle above all else: ${angle.trim()}. Still give brief context on the company overall.`
      : `Organize the report under clear markdown headings covering: company overview & legitimacy, ownership & corporate structure, funding or financials, key products/services, market position, leadership, recent news (with dates), and any controversies, legal issues, or red flags.`,
    RESEARCH_GUIDELINES,
  ].join('\n\n')
}

// Merge a patch into one section of the row's `sections` json.
async function patchSection(
  reportId: string,
  key: SectionKey,
  patch: Partial<SectionState>,
) {
  const [row] = await db
    .select({ sections: researchReport.sections })
    .from(researchReport)
    .where(eq(researchReport.id, reportId))
    .limit(1)
  const sections: Sections = row?.sections ?? {
    main: { status: 'pending' },
    profile: { status: 'skipped' },
    competitor: { status: 'skipped' },
    reviews: { status: 'skipped' },
  }
  sections[key] = { ...sections[key], ...patch }
  await db
    .update(researchReport)
    .set({ sections })
    .where(eq(researchReport.id, reportId))
}

// Deep brand profile + visual identity. Reads the row's stored citations to
// locate the official site. Never throws.
// Record a section's terminal state, treating aborts as 'cancelled'.
async function finishSection(
  reportId: string,
  section: DeepSection,
  ctrl: AbortController,
  t: number,
  err: unknown,
) {
  running.delete(jobKey(reportId, section))
  const cancelled = ctrl.signal.aborted
  await patchSection(reportId, section, {
    status: cancelled ? 'cancelled' : 'error',
    durationMs: Date.now() - t,
    error: cancelled
      ? 'Cancelled'
      : err instanceof Error
        ? err.message
        : 'Failed',
  })
}

// Deep brand profile + visual identity. Reads the row's stored citations to
// locate the official site. Never throws; abortable via the registry.
async function runProfileSection(reportId: string, brand: string) {
  const ctrl = new AbortController()
  running.set(jobKey(reportId, 'profile'), ctrl)
  await patchSection(reportId, 'profile', {
    status: 'pending',
    error: undefined,
  })
  const t = Date.now()
  try {
    const [row] = await db
      .select({ citations: researchReport.citations })
      .from(researchReport)
      .where(eq(researchReport.id, reportId))
      .limit(1)
    const profile = await extractBrandProfile(
      brand,
      row?.citations ?? [],
      ctrl.signal,
    )
    if (!profile) throw new Error('No official site found to profile')
    await db
      .update(researchReport)
      .set({ snapshot: profile })
      .where(eq(researchReport.id, reportId))
    running.delete(jobKey(reportId, 'profile'))
    await patchSection(reportId, 'profile', {
      status: 'complete',
      durationMs: Date.now() - t,
    })
  } catch (err) {
    await finishSection(reportId, 'profile', ctrl, t, err)
  }
}

// Competitive-intelligence research. Independent of the main report. Never
// throws; abortable via the registry.
async function runCompetitorSection(reportId: string, brand: string) {
  const ctrl = new AbortController()
  running.set(jobKey(reportId, 'competitor'), ctrl)
  await patchSection(reportId, 'competitor', {
    status: 'pending',
    error: undefined,
  })
  const t = Date.now()
  try {
    const res = await runCompetitorIntel(brand, undefined, ctrl.signal)
    await db
      .update(researchReport)
      .set({
        competitorReport: res.report,
        competitorCitations: res.citations,
      })
      .where(eq(researchReport.id, reportId))
    running.delete(jobKey(reportId, 'competitor'))
    await patchSection(reportId, 'competitor', {
      status: 'complete',
      durationMs: Date.now() - t,
    })
  } catch (err) {
    await finishSection(reportId, 'competitor', ctrl, t, err)
  }
}

// Reviews & reputation research. Independent of the main report. Never throws;
// abortable via the registry.
async function runReviewSection(reportId: string, brand: string) {
  const ctrl = new AbortController()
  running.set(jobKey(reportId, 'reviews'), ctrl)
  await patchSection(reportId, 'reviews', {
    status: 'pending',
    error: undefined,
  })
  const t = Date.now()
  try {
    const res = await runReviewIntel(brand, undefined, ctrl.signal)
    await db
      .update(researchReport)
      .set({ reviewReport: res.report, reviewCitations: res.citations })
      .where(eq(researchReport.id, reportId))
    running.delete(jobKey(reportId, 'reviews'))
    await patchSection(reportId, 'reviews', {
      status: 'complete',
      durationMs: Date.now() - t,
    })
  } catch (err) {
    await finishSection(reportId, 'reviews', ctrl, t, err)
  }
}

// Fire-and-forget background job: main report, then the enabled deep-dives in
// parallel. Never throws — it owns each section's terminal state.
async function runResearchJob(
  reportId: string,
  brand: string,
  query: string,
  mode: 'fast' | 'balanced',
  analyses: Analyses,
) {
  const t = Date.now()
  try {
    const result = await runResearch(
      query,
      mode,
      (label) =>
        void db
          .update(researchReport)
          .set({ progress: label })
          .where(eq(researchReport.id, reportId)),
    )

    await db
      .update(researchReport)
      .set({
        status: 'complete',
        report: result.report,
        citations: result.citations,
        trust: computeTrust(result.report, result.citations),
        progress: null,
        updatedAt: new Date(),
      })
      .where(eq(researchReport.id, reportId))
    await patchSection(reportId, 'main', {
      status: 'complete',
      durationMs: Date.now() - t,
    })
  } catch (err) {
    await db
      .update(researchReport)
      .set({
        status: 'error',
        error: err instanceof Error ? err.message : 'Unknown error',
        progress: null,
        updatedAt: new Date(),
      })
      .where(eq(researchReport.id, reportId))
    await patchSection(reportId, 'main', {
      status: 'error',
      durationMs: Date.now() - t,
      error: err instanceof Error ? err.message : 'Unknown error',
    })
    return // no citations → deep-dives can't run
  }

  await Promise.all([
    analyses.profile ? runProfileSection(reportId, brand) : null,
    analyses.competitor ? runCompetitorSection(reportId, brand) : null,
    analyses.reviews ? runReviewSection(reportId, brand) : null,
  ])
}

// Insert a pending row and kick off the background job. Returns immediately.
async function startReport(
  userId: string,
  brand: string,
  query: string,
  mode: 'fast' | 'balanced',
  analyses: Analyses,
) {
  const sections: Sections = {
    main: { status: 'pending' },
    profile: { status: analyses.profile ? 'pending' : 'skipped' },
    competitor: { status: analyses.competitor ? 'pending' : 'skipped' },
    reviews: { status: analyses.reviews ? 'pending' : 'skipped' },
  }
  const [row] = await db
    .insert(researchReport)
    .values({
      userId,
      brand,
      query,
      mode,
      status: 'pending',
      progress: 'Queued…',
      sections,
    })
    .returning({ id: researchReport.id })

  void runResearchJob(row.id, brand, query, mode, analyses)
  return { id: row.id }
}

export const listReports = createServerFn({ method: 'GET' }).handler(
  async () => {
    const { requireUser } = await import('./auth.server')
    const user = await requireUser()
    return db
      .select({
        id: researchReport.id,
        brand: researchReport.brand,
        mode: researchReport.mode,
        status: researchReport.status,
        trust: researchReport.trust,
        createdAt: researchReport.createdAt,
      })
      .from(researchReport)
      .where(eq(researchReport.userId, user.id))
      .orderBy(desc(researchReport.createdAt))
  },
)

export const getReport = createServerFn({ method: 'GET' })
  .inputValidator((id: string) => {
    if (!id) throw new Error('id required')
    return id
  })
  .handler(async ({ data: id }) => {
    const { requireUser } = await import('./auth.server')
    const user = await requireUser()
    const [row] = await db
      .select()
      .from(researchReport)
      .where(eq(researchReport.id, id))
      .limit(1)
    if (!row || row.userId !== user.id) throw new Error('NOT_FOUND')
    return row
  })

export const createReport = createServerFn({ method: 'POST' })
  .inputValidator(
    (data: {
      brand: string
      angle?: string
      mode?: 'fast' | 'balanced'
      profile?: boolean
      competitor?: boolean
      reviews?: boolean
    }) => {
      const brand = data.brand?.trim()
      if (!brand) throw new Error('Brand is required')
      return {
        brand,
        angle: data.angle?.trim() ?? '',
        mode: data.mode === 'balanced' ? 'balanced' : 'fast',
        // Deep-dives default on unless explicitly disabled.
        profile: data.profile !== false,
        competitor: data.competitor !== false,
        reviews: data.reviews !== false,
      } as const
    },
  )
  .handler(async ({ data }) => {
    const { requireUser } = await import('./auth.server')
    const user = await requireUser()
    const query = buildQuery(data.brand, data.angle)
    return startReport(user.id, data.brand, query, data.mode, {
      profile: data.profile,
      competitor: data.competitor,
      reviews: data.reviews,
    })
  })

// Start a fresh report reusing an existing one's brand/query/mode + analyses.
export const rerunReport = createServerFn({ method: 'POST' })
  .inputValidator((id: string) => {
    if (!id) throw new Error('id required')
    return id
  })
  .handler(async ({ data: id }) => {
    const { requireUser } = await import('./auth.server')
    const user = await requireUser()
    const [row] = await db
      .select()
      .from(researchReport)
      .where(eq(researchReport.id, id))
      .limit(1)
    if (!row || row.userId !== user.id) throw new Error('NOT_FOUND')
    return startReport(user.id, row.brand, row.query, row.mode, {
      profile: row.sections?.profile.status !== 'skipped',
      competitor: row.sections?.competitor.status !== 'skipped',
      reviews: row.sections?.reviews.status !== 'skipped',
    })
  })

const validSection = (s: unknown): s is DeepSection =>
  s === 'profile' || s === 'competitor' || s === 'reviews'

function startSection(id: string, brand: string, section: DeepSection) {
  if (section === 'profile') void runProfileSection(id, brand)
  else if (section === 'competitor') void runCompetitorSection(id, brand)
  else void runReviewSection(id, brand)
}

// Re-run a single deep-dive section on an existing report. Fire-and-forget.
export const rerunSection = createServerFn({ method: 'POST' })
  .inputValidator((data: { id: string; section: DeepSection }) => {
    if (!data.id) throw new Error('id required')
    if (!validSection(data.section)) throw new Error('invalid section')
    return data
  })
  .handler(async ({ data }) => {
    const { requireUser } = await import('./auth.server')
    const user = await requireUser()
    const [row] = await db
      .select({ userId: researchReport.userId, brand: researchReport.brand })
      .from(researchReport)
      .where(eq(researchReport.id, data.id))
      .limit(1)
    if (!row || row.userId !== user.id) throw new Error('NOT_FOUND')
    startSection(data.id, row.brand, data.section)
    return { ok: true }
  })

// Cancel an in-flight deep-dive section (aborts the Tabstack request).
export const cancelSection = createServerFn({ method: 'POST' })
  .inputValidator((data: { id: string; section: DeepSection }) => {
    if (!data.id) throw new Error('id required')
    if (!validSection(data.section)) throw new Error('invalid section')
    return data
  })
  .handler(async ({ data }) => {
    const { requireUser } = await import('./auth.server')
    const user = await requireUser()
    const [row] = await db
      .select({ userId: researchReport.userId })
      .from(researchReport)
      .where(eq(researchReport.id, data.id))
      .limit(1)
    if (!row || row.userId !== user.id) throw new Error('NOT_FOUND')
    running.get(jobKey(data.id, data.section))?.abort()
    return { ok: true }
  })

export const deleteReport = createServerFn({ method: 'POST' })
  .inputValidator((id: string) => {
    if (!id) throw new Error('id required')
    return id
  })
  .handler(async ({ data: id }) => {
    const { requireUser } = await import('./auth.server')
    const user = await requireUser()
    const [row] = await db
      .select({ userId: researchReport.userId })
      .from(researchReport)
      .where(eq(researchReport.id, id))
      .limit(1)
    if (!row || row.userId !== user.id) throw new Error('NOT_FOUND')
    await db.delete(researchReport).where(eq(researchReport.id, id))
    return { ok: true }
  })

// Toggle public sharing. On enable, mints a share token (once); on disable,
// clears it. Returns the current shareId (null when off).
export const setShare = createServerFn({ method: 'POST' })
  .inputValidator((data: { id: string; enabled: boolean }) => {
    if (!data.id) throw new Error('id required')
    return { id: data.id, enabled: !!data.enabled }
  })
  .handler(async ({ data }) => {
    const { requireUser } = await import('./auth.server')
    const user = await requireUser()
    const [row] = await db
      .select({
        userId: researchReport.userId,
        shareId: researchReport.shareId,
      })
      .from(researchReport)
      .where(eq(researchReport.id, data.id))
      .limit(1)
    if (!row || row.userId !== user.id) throw new Error('NOT_FOUND')

    const shareId = data.enabled ? (row.shareId ?? crypto.randomUUID()) : null
    await db
      .update(researchReport)
      .set({ shareId })
      .where(eq(researchReport.id, data.id))
    return { shareId }
  })

// Public, no auth. Returns only curated read-only fields for a shared report.
export const getSharedReport = createServerFn({ method: 'GET' })
  .inputValidator((shareId: string) => {
    if (!shareId) throw new Error('shareId required')
    return shareId
  })
  .handler(async ({ data: shareId }) => {
    const [row] = await db
      .select({
        brand: researchReport.brand,
        mode: researchReport.mode,
        status: researchReport.status,
        report: researchReport.report,
        citations: researchReport.citations,
        snapshot: researchReport.snapshot,
        competitorReport: researchReport.competitorReport,
        competitorCitations: researchReport.competitorCitations,
        reviewReport: researchReport.reviewReport,
        reviewCitations: researchReport.reviewCitations,
        trust: researchReport.trust,
        createdAt: researchReport.createdAt,
      })
      .from(researchReport)
      .where(eq(researchReport.shareId, shareId))
      .limit(1)
    if (!row || row.status !== 'complete') return null
    return row
  })

// Global full-text search across the user's reports (brand + all report bodies).
export const searchReports = createServerFn({ method: 'GET' })
  .inputValidator((q: string) => (q ?? '').trim())
  .handler(async ({ data: q }) => {
    const { requireUser } = await import('./auth.server')
    const user = await requireUser()
    if (q.length < 2) return []
    const needle = `%${q.replace(/[%_]/g, (m) => `\\${m}`)}%`
    return db
      .select({
        id: researchReport.id,
        brand: researchReport.brand,
        status: researchReport.status,
      })
      .from(researchReport)
      .where(
        and(
          eq(researchReport.userId, user.id),
          or(
            like(researchReport.brand, needle),
            like(researchReport.report, needle),
            like(researchReport.competitorReport, needle),
            like(researchReport.reviewReport, needle),
          ),
        ),
      )
      .orderBy(desc(researchReport.createdAt))
      .limit(8)
  })
