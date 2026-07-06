import { Link, createFileRoute, useRouter } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import {
  Check,
  Copy,
  Download,
  Link2,
  Loader2,
  Printer,
  RotateCw,
  Trash2,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { ReportContent } from '@/components/report-content'
import { StatusBadge } from '@/components/status-badge'
import { LocalDate } from '@/components/local-date'
import {
  cancelSection,
  deleteReport,
  getReport,
  rerunReport,
  rerunSection,
  setShare,
} from '@/lib/server/research'
import { downloadFile, reportToMarkdown, slugify } from '@/lib/export'
import type { Sections } from '@/db/schema'

export const Route = createFileRoute('/_authed/research/$id')({
  loader: ({ params }) => getReport({ data: params.id }),
  head: ({ loaderData }) => ({
    meta: [
      {
        title: loaderData
          ? `${loaderData.brand} · BrandIntel`
          : 'Report · BrandIntel',
      },
    ],
  }),
  pendingComponent: ReportPending,
  component: ReportView,
})

function ReportPending() {
  return (
    <div>
      <Skeleton className="h-6 w-32" />
      <Skeleton className="mt-6 h-9 w-64" />
      <Skeleton className="mt-2 h-4 w-48" />
      <Skeleton className="mt-6 h-64 w-full" />
    </div>
  )
}

function ReportView() {
  const report = Route.useLoaderData()
  const router = useRouter()
  const [busy, setBusy] = useState(false)

  // Poll while the main job or any deep-dive section is still running.
  const s = report.sections
  const anyPending =
    report.status === 'pending' ||
    s?.profile.status === 'pending' ||
    s?.competitor.status === 'pending' ||
    s?.reviews.status === 'pending'
  useEffect(() => {
    if (!anyPending) return
    const t = setInterval(() => router.invalidate(), 2500)
    return () => clearInterval(t)
  }, [anyPending, router])

  async function onDelete() {
    if (!window.confirm('Delete this report?')) return
    setBusy(true)
    try {
      await deleteReport({ data: report.id })
      toast.success('Report deleted')
      router.navigate({ to: '/dashboard' })
    } catch {
      toast.error('Failed to delete')
      setBusy(false)
    }
  }

  async function onRerun() {
    setBusy(true)
    try {
      const { id } = await rerunReport({ data: report.id })
      toast.success('Re-running research')
      router.navigate({ to: '/research/$id', params: { id } })
    } catch {
      toast.error('Failed to re-run')
      setBusy(false)
    }
  }

  function onExportMarkdown() {
    downloadFile(`${slugify(report.brand)}.md`, reportToMarkdown(report))
  }

  const isComplete = report.status === 'complete'

  return (
    <article className="mx-auto max-w-5xl">
      <div className="bg-background/80 no-print sticky top-16 z-30 flex flex-wrap items-center justify-between gap-2 border-b py-3 backdrop-blur">
        <Link
          to="/dashboard"
          className="text-muted-foreground hover:text-foreground text-sm"
        >
          ← Back to dashboard
        </Link>
        <div className="flex flex-wrap gap-2">
          {isComplete && (
            <>
              <Button variant="outline" size="sm" onClick={onExportMarkdown}>
                <Download className="mr-1 h-4 w-4" /> Markdown
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => window.print()}
              >
                <Printer className="mr-1 h-4 w-4" /> PDF
              </Button>
            </>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={onRerun}
            disabled={busy || report.status === 'pending'}
          >
            <RotateCw className="mr-1 h-4 w-4" /> Re-run
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={onDelete}
            disabled={busy}
            className="text-destructive hover:text-destructive"
          >
            <Trash2 className="mr-1 h-4 w-4" /> Delete
          </Button>
        </div>
      </div>

      <header className="mt-6 flex items-center gap-3">
        <h1 className="text-3xl font-bold tracking-tight">{report.brand}</h1>
        <StatusBadge status={report.status} />
      </header>
      <p className="text-muted-foreground mt-1 text-sm">
        <LocalDate value={report.createdAt} /> · {report.mode} mode
      </p>

      {isComplete && (
        <ShareBox reportId={report.id} initialShareId={report.shareId} />
      )}

      {report.status === 'pending' && (
        <Card className="mt-6 flex-row items-center gap-3 p-6">
          <Loader2 className="text-primary h-5 w-5 animate-spin" />
          <span className="text-muted-foreground">
            {report.progress ?? 'Working…'}
          </span>
        </Card>
      )}

      {report.status === 'error' && (
        <div className="border-destructive/30 bg-destructive/10 text-destructive mt-6 rounded-lg border p-4 text-sm">
          Research failed: {report.error ?? 'unknown error'}
        </div>
      )}

      {isComplete && report.sections && (
        <AnalysesPanel reportId={report.id} sections={report.sections} />
      )}

      <ReportContent data={report} sections={report.sections} />
    </article>
  )
}

function fmtDuration(ms?: number) {
  if (!ms) return null
  const sec = Math.round(ms / 1000)
  return sec < 60 ? `${sec}s` : `${Math.floor(sec / 60)}m ${sec % 60}s`
}

const sectionMeta = {
  main: { label: 'Due-diligence report' },
  profile: { label: 'Brand profile' },
  competitor: { label: 'Competitive intelligence' },
  reviews: { label: 'Reviews & reputation' },
} as const

const SECTION_ORDER = ['main', 'profile', 'competitor', 'reviews'] as const
type DeepSection = 'profile' | 'competitor' | 'reviews'

function AnalysesPanel({
  reportId,
  sections,
}: {
  reportId: string
  sections: Sections
}) {
  const router = useRouter()
  const [busy, setBusy] = useState<string | null>(null)

  async function rerun(section: DeepSection) {
    setBusy(section)
    try {
      await rerunSection({ data: { id: reportId, section } })
      toast.success(`Re-running ${sectionMeta[section].label.toLowerCase()}`)
      router.invalidate()
    } catch {
      toast.error('Failed to re-run')
    } finally {
      setBusy(null)
    }
  }

  async function cancel(section: DeepSection) {
    setBusy(section)
    try {
      await cancelSection({ data: { id: reportId, section } })
      toast.success('Cancelling…')
      router.invalidate()
    } catch {
      toast.error('Failed to cancel')
    } finally {
      setBusy(null)
    }
  }

  return (
    <Card className="mt-6 gap-0 p-0">
      <div className="px-4 py-3">
        <span className="text-sm font-medium">Analyses</span>
      </div>
      <ul className="divide-border divide-y border-t">
        {SECTION_ORDER.map((key) => {
          const sec = sections[key]
          if (!sec || sec.status === 'skipped') return null
          const deep = key === 'main' ? null : (key as DeepSection)
          return (
            <li
              key={key}
              className="flex items-center justify-between gap-3 px-4 py-3"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium">{sectionMeta[key].label}</p>
                <p className="text-muted-foreground truncate text-xs">
                  {sec.status === 'error'
                    ? (sec.error ?? 'Failed')
                    : (fmtDuration(sec.durationMs) ?? sec.status)}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <StatusBadge status={sec.status} />
                {deep &&
                  (sec.status === 'pending' ? (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Cancel ${sectionMeta[key].label}`}
                      disabled={busy === deep}
                      onClick={() => cancel(deep)}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  ) : (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Re-run ${sectionMeta[key].label}`}
                      disabled={busy === deep}
                      onClick={() => rerun(deep)}
                    >
                      <RotateCw className="h-4 w-4" />
                    </Button>
                  ))}
              </div>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}

function ShareBox({
  reportId,
  initialShareId,
}: {
  reportId: string
  initialShareId: string | null
}) {
  const [shareId, setShareId] = useState(initialShareId)
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)

  const url =
    shareId && typeof window !== 'undefined'
      ? `${window.location.origin}/share/${shareId}`
      : ''

  async function toggle(enabled: boolean) {
    setBusy(true)
    try {
      const res = await setShare({ data: { id: reportId, enabled } })
      setShareId(res.shareId)
      toast.success(enabled ? 'Public link enabled' : 'Sharing disabled')
    } catch {
      toast.error('Failed to update sharing')
    } finally {
      setBusy(false)
    }
  }

  function copy() {
    navigator.clipboard.writeText(url)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  return (
    <Card className="no-print mt-6 gap-3 p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-medium">
          <Link2 className="h-4 w-4" /> Public share link
        </div>
        <Button
          variant={shareId ? 'outline' : 'default'}
          size="sm"
          disabled={busy}
          onClick={() => toggle(!shareId)}
        >
          {shareId ? 'Disable' : 'Enable'}
        </Button>
      </div>
      {shareId && (
        <div className="flex gap-2">
          <Input readOnly value={url} className="text-muted-foreground" />
          <Button
            variant="outline"
            size="icon"
            onClick={copy}
            aria-label="Copy link"
          >
            {copied ? (
              <Check className="h-4 w-4" />
            ) : (
              <Copy className="h-4 w-4" />
            )}
          </Button>
        </div>
      )}
    </Card>
  )
}
