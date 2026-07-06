import { Link, createFileRoute, useRouter } from '@tanstack/react-router'
import { useEffect, useMemo, useState } from 'react'
import { Search, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { StatusBadge } from '@/components/status-badge'
import { TrustBadge } from '@/components/trust-badge'
import { LocalDate } from '@/components/local-date'
import { deleteReport, listReports } from '@/lib/server/research'

export const Route = createFileRoute('/_authed/dashboard')({
  head: () => ({ meta: [{ title: 'Dashboard · BrandIntel' }] }),
  loader: () => listReports(),
  pendingComponent: DashboardPending,
  component: Dashboard,
})

function DashboardPending() {
  return (
    <div>
      <Skeleton className="h-8 w-48" />
      <Skeleton className="mt-6 h-10 w-full" />
      <Card className="mt-4 gap-0 overflow-hidden p-0">
        <ul className="divide-border divide-y">
          {Array.from({ length: 4 }).map((_, i) => (
            <li key={i} className="flex items-center justify-between px-5 py-4">
              <div className="space-y-2">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-3 w-28" />
              </div>
              <Skeleton className="h-6 w-20 rounded-full" />
            </li>
          ))}
        </ul>
      </Card>
    </div>
  )
}

const FILTERS = ['all', 'complete', 'pending', 'error'] as const
type Filter = (typeof FILTERS)[number]

function Dashboard() {
  const reports = Route.useLoaderData()
  const router = useRouter()
  const [deleting, setDeleting] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<Filter>('all')

  // Refresh while any report is still running.
  const anyPending = reports.some((r) => r.status === 'pending')
  useEffect(() => {
    if (!anyPending) return
    const t = setInterval(() => router.invalidate(), 3000)
    return () => clearInterval(t)
  }, [anyPending, router])

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return reports.filter((r) => {
      if (filter !== 'all' && r.status !== filter) return false
      if (needle && !r.brand.toLowerCase().includes(needle)) return false
      return true
    })
  }, [reports, q, filter])

  const completed = reports.filter((r) => r.status === 'complete').length

  async function onDelete(id: string) {
    if (!window.confirm('Delete this report?')) return
    setDeleting(id)
    try {
      await deleteReport({ data: id })
      toast.success('Report deleted')
      router.invalidate()
    } catch {
      toast.error('Failed to delete')
    } finally {
      setDeleting(null)
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight">Your research</h1>

      {reports.length > 0 && (
        <div className="mt-6 grid grid-cols-2 gap-3">
          <Stat label="Reports" value={String(reports.length)} />
          <Stat label="Completed" value={String(completed)} />
        </div>
      )}

      {reports.length === 0 ? (
        <Card className="mt-10 items-center border-dashed p-12 text-center">
          <p className="text-muted-foreground">No reports yet.</p>
          <Link
            to="/research/new"
            className="text-primary mt-3 inline-block font-medium hover:underline"
          >
            Run your first brand analysis →
          </Link>
        </Card>
      ) : (
        <>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2" />
              <Input
                placeholder="Search by brand…"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                className="pl-9"
              />
            </div>
            <div className="flex gap-1">
              {FILTERS.map((f) => (
                <Button
                  key={f}
                  variant={filter === f ? 'default' : 'outline'}
                  size="sm"
                  className="capitalize"
                  onClick={() => setFilter(f)}
                >
                  {f}
                </Button>
              ))}
            </div>
          </div>

          {filtered.length === 0 ? (
            <p className="text-muted-foreground mt-8 text-center text-sm">
              No reports match.
            </p>
          ) : (
            <Card className="mt-4 gap-0 overflow-hidden p-0">
              <ul className="divide-border divide-y">
                {filtered.map((r) => (
                  <li
                    key={r.id}
                    className="hover:bg-accent flex items-center justify-between pr-3"
                  >
                    <Link
                      to="/research/$id"
                      params={{ id: r.id }}
                      className="flex flex-1 items-center justify-between px-5 py-4"
                    >
                      <div>
                        <p className="font-medium">{r.brand}</p>
                        <p className="text-muted-foreground text-sm">
                          <LocalDate value={r.createdAt} /> · {r.mode}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {r.trust && <TrustBadge trust={r.trust} />}
                        <StatusBadge status={r.status} />
                      </div>
                    </Link>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Delete report"
                      disabled={deleting === r.id}
                      onClick={() => onDelete(r.id)}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </>
      )}
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Card className="gap-1 p-4">
      <span className="text-muted-foreground text-xs tracking-wide uppercase">
        {label}
      </span>
      <span className="text-2xl font-bold tracking-tight">{value}</span>
    </Card>
  )
}
