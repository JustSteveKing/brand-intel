import { createFileRoute, notFound } from '@tanstack/react-router'
import { Download, Printer } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ReportContent } from '@/components/report-content'
import { LocalDate } from '@/components/local-date'
import { getSharedReport } from '@/lib/server/research'
import { downloadFile, reportToMarkdown, slugify } from '@/lib/export'

export const Route = createFileRoute('/share/$shareId')({
  loader: async ({ params }) => {
    const report = await getSharedReport({ data: params.shareId })
    if (!report) throw notFound()
    return report
  },
  head: ({ loaderData }) => ({
    meta: [
      {
        title: loaderData
          ? `${loaderData.brand} · Shared report`
          : 'Shared report · BrandIntel',
      },
    ],
  }),
  component: SharedReport,
  notFoundComponent: NotFound,
})

function SharedReport() {
  const report = Route.useLoaderData()

  return (
    <article className="mx-auto max-w-3xl">
      <div className="no-print flex items-center justify-between">
        <span className="text-muted-foreground text-xs tracking-wide uppercase">
          Shared read-only report
        </span>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              downloadFile(
                `${slugify(report.brand)}.md`,
                reportToMarkdown(report),
              )
            }
          >
            <Download className="mr-1 h-4 w-4" /> Markdown
          </Button>
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="mr-1 h-4 w-4" /> PDF
          </Button>
        </div>
      </div>

      <header className="mt-3">
        <h1 className="text-3xl font-bold tracking-tight">{report.brand}</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          <LocalDate value={report.createdAt} /> · {report.mode} mode
        </p>
      </header>

      <ReportContent data={report} />
    </article>
  )
}

function NotFound() {
  return (
    <div className="py-20 text-center">
      <h1 className="text-2xl font-bold tracking-tight">Report not found</h1>
      <p className="text-muted-foreground mt-2">
        This link is invalid or sharing has been disabled.
      </p>
    </div>
  )
}
