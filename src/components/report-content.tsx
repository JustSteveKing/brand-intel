import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { FileText, MessageSquareText, Swords } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { TrustCard } from '@/components/trust-badge'
import type { BrandSnapshot, Citation, Sections, TrustScore } from '@/db/schema'

export type ReportData = {
  report: string | null
  citations: Array<Citation> | null
  snapshot: BrandSnapshot | null
  competitorReport: string | null
  competitorCitations: Array<Citation> | null
  reviewReport: string | null
  reviewCitations: Array<Citation> | null
  trust: TrustScore | null
}

// Read-only body shared by the owner's report page and the public share page.
// `sections` (owner only) drives placeholder skeletons for in-flight analyses.
export function ReportContent({
  data,
  sections,
}: {
  data: ReportData
  sections?: Sections | null
}) {
  return (
    <>
      {data.trust && <TrustCard trust={data.trust} />}

      {data.snapshot ? (
        <SnapshotCard snapshot={data.snapshot} />
      ) : (
        sections?.profile.status === 'pending' && <ProfileSkeleton />
      )}

      {data.report && (
        <section className="mt-10">
          <SectionHeading icon={<FileText className="text-brand size-5" />}>
            Due-diligence report
          </SectionHeading>
          <Prose className="mt-4">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
              {data.report}
            </ReactMarkdown>
          </Prose>
          <Sources title="Sources" citations={data.citations} />
        </section>
      )}

      <IntelSection
        icon={<Swords className="text-brand size-5" />}
        title="Competitive intelligence"
        report={data.competitorReport}
        citations={data.competitorCitations}
        pending={sections?.competitor.status === 'pending'}
      />

      <IntelSection
        icon={<MessageSquareText className="text-brand size-5" />}
        title="Reviews & reputation"
        report={data.reviewReport}
        citations={data.reviewCitations}
        pending={sections?.reviews.status === 'pending'}
      />
    </>
  )
}

function SectionHeading({
  icon,
  children,
}: {
  icon: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <div className="flex items-center gap-2">
      {icon}
      <h2 className="text-lg font-semibold tracking-tight">{children}</h2>
    </div>
  )
}

// A titled markdown intel section with its own sources, or a skeleton while
// the analysis is still running.
function IntelSection({
  icon,
  title,
  report,
  citations,
  pending,
}: {
  icon: React.ReactNode
  title: string
  report: string | null
  citations: Array<Citation> | null
  pending?: boolean
}) {
  if (!report && !pending) return null
  return (
    <section className="mt-10">
      <SectionHeading icon={icon}>{title}</SectionHeading>
      {report ? (
        <>
          <Prose className="mt-4">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{report}</ReactMarkdown>
          </Prose>
          <Sources title={`${title} sources`} citations={citations} />
        </>
      ) : (
        <Card className="mt-4 gap-3 p-8">
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
          <Skeleton className="h-4 w-2/3" />
        </Card>
      )}
    </section>
  )
}

function ProfileSkeleton() {
  return (
    <Card className="mt-6 gap-4 p-6">
      <div className="flex items-start gap-4">
        <Skeleton className="h-12 w-12 rounded-lg" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-4 w-56" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="space-y-1.5">
            <Skeleton className="h-3 w-16" />
            <Skeleton className="h-4 w-24" />
          </div>
        ))}
      </div>
    </Card>
  )
}

function Prose({
  children,
  className = '',
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <Card
      className={`prose prose-slate dark:prose-invert mt-6 max-w-none p-8 ${className}`}
    >
      {children}
    </Card>
  )
}

function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

// Merge duplicate URLs (combine their claims), preserving first-seen order.
function dedupeCitations(citations: Array<Citation>): Array<Citation> {
  const map = new Map<string, Citation>()
  for (const c of citations) {
    const existing = map.get(c.url)
    if (existing) {
      existing.claims = [...new Set([...existing.claims, ...c.claims])]
    } else {
      map.set(c.url, { url: c.url, claims: [...c.claims] })
    }
  }
  return [...map.values()]
}

function Sources({
  title,
  citations,
}: {
  title: string
  citations: Array<Citation> | null
}) {
  if (!citations || citations.length === 0) return null
  const deduped = dedupeCitations(citations)
  const domains = new Set(deduped.map((c) => hostOf(c.url)))
  return (
    <section className="mt-6">
      <div className="text-muted-foreground flex items-baseline justify-between text-xs tracking-wide uppercase">
        <h3 className="font-medium">{title}</h3>
        <span>
          {deduped.length} source{deduped.length === 1 ? '' : 's'} ·{' '}
          {domains.size} domain{domains.size === 1 ? '' : 's'}
        </span>
      </div>
      <ol className="mt-3 space-y-3">
        {deduped.map((c, i) => (
          <Card key={c.url + i} className="p-4">
            <a
              href={c.url}
              target="_blank"
              rel="noreferrer"
              className="text-primary flex items-center gap-2 text-sm font-medium hover:underline"
            >
              <img
                src={faviconUrl(c.url, 32)}
                alt=""
                loading="lazy"
                className="h-4 w-4 shrink-0 rounded-sm"
              />
              <span className="truncate">{c.url}</span>
            </a>
            {c.claims.length > 0 && (
              <ul className="text-muted-foreground mt-2 list-disc pl-5 text-sm">
                {c.claims.map((claim, j) => (
                  <li key={j}>{claim}</li>
                ))}
              </ul>
            )}
          </Card>
        ))}
      </ol>
    </section>
  )
}

function SnapshotCard({ snapshot }: { snapshot: BrandSnapshot }) {
  const facts: Array<[string, string | undefined]> = [
    ['Founded', snapshot.founded],
    ['HQ', snapshot.headquarters],
    ['Size', snapshot.size],
    ['Industry', snapshot.industry],
    ['Business model', snapshot.businessModel],
    ['Target market', snapshot.targetMarket],
    ['Funding', snapshot.funding],
  ].filter(([, v]) => v) as Array<[string, string]>

  return (
    <Card className="mt-6 gap-4 p-6">
      <div className="flex items-start gap-4">
        {snapshot.website && (
          <img
            src={faviconUrl(snapshot.website)}
            alt=""
            loading="lazy"
            className="bg-muted h-12 w-12 shrink-0 rounded-lg object-contain p-2"
          />
        )}
        <div className="flex-1">
          <h2 className="text-lg font-semibold">{snapshot.name ?? 'Brand'}</h2>
          {snapshot.tagline && (
            <p className="text-muted-foreground italic">{snapshot.tagline}</p>
          )}
          {snapshot.description && (
            <p className="mt-1 text-sm">{snapshot.description}</p>
          )}
        </div>
      </div>

      {facts.length > 0 && (
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3">
          {facts.map(([k, v]) => (
            <div key={k}>
              <dt className="text-muted-foreground text-xs tracking-wide uppercase">
                {k}
              </dt>
              <dd className="text-sm font-medium">{v}</dd>
            </div>
          ))}
        </dl>
      )}

      {snapshot.products && snapshot.products.length > 0 && (
        <Field label="Products & services">
          <div className="flex flex-wrap gap-1.5">
            {snapshot.products.map((p) => (
              <span
                key={p}
                className="bg-secondary text-secondary-foreground rounded-full px-2.5 py-0.5 text-xs"
              >
                {p}
              </span>
            ))}
          </div>
        </Field>
      )}

      {snapshot.leadership && snapshot.leadership.length > 0 && (
        <Field label="Leadership">
          <ul className="text-sm">
            {snapshot.leadership.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        </Field>
      )}

      {snapshot.colors && snapshot.colors.length > 0 && (
        <Field label="Brand colors">
          <div className="flex flex-wrap gap-3">
            {snapshot.colors.map((c) => (
              <div key={c.hex} className="flex items-center gap-2">
                <span
                  className="border-border h-7 w-7 rounded-md border"
                  style={{ backgroundColor: c.hex }}
                />
                <span className="text-xs">
                  <span className="font-medium">{c.hex}</span>
                  {c.name && (
                    <span className="text-muted-foreground"> · {c.name}</span>
                  )}
                </span>
              </div>
            ))}
          </div>
        </Field>
      )}

      {snapshot.fonts && snapshot.fonts.length > 0 && (
        <Field label="Typography">
          <p className="text-sm">{snapshot.fonts.join(', ')}</p>
        </Field>
      )}

      {(snapshot.website ||
        (snapshot.socials && snapshot.socials.length > 0)) && (
        <div className="flex flex-wrap gap-3 text-sm">
          {snapshot.website && (
            <a
              href={snapshot.website}
              target="_blank"
              rel="noreferrer"
              className="text-primary hover:underline"
            >
              Website
            </a>
          )}
          {snapshot.socials?.map((s) => (
            <a
              key={s}
              href={s}
              target="_blank"
              rel="noreferrer"
              className="text-primary hover:underline"
            >
              {hostOf(s)}
            </a>
          ))}
        </div>
      )}
    </Card>
  )
}

function Field({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <div className="space-y-1.5">
      <p className="text-muted-foreground text-xs tracking-wide uppercase">
        {label}
      </p>
      {children}
    </div>
  )
}

// Google S2 favicon service — no fetching/extraction, just an <img src>.
function faviconUrl(url: string | undefined, size = 64) {
  if (!url) return ''
  try {
    return `https://www.google.com/s2/favicons?domain=${new URL(url).hostname}&sz=${size}`
  } catch {
    return ''
  }
}
