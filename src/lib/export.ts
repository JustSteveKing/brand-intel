import type { BrandSnapshot, Citation } from '@/db/schema'

type Exportable = {
  brand: string
  mode: string
  createdAt: Date | string | number
  report: string | null
  citations: Array<Citation> | null
  snapshot: BrandSnapshot | null
  competitorReport: string | null
  competitorCitations: Array<Citation> | null
}

function sourcesBlock(lines: Array<string>, citations: Array<Citation> | null) {
  if (!citations?.length) return
  citations.forEach((c, i) => {
    lines.push(`${i + 1}. ${c.url}`)
    c.claims.forEach((claim) => lines.push(`   - ${claim}`))
  })
  lines.push('')
}

// Build a self-contained markdown document from a report.
export function reportToMarkdown(r: Exportable): string {
  const lines: Array<string> = []
  lines.push(`# ${r.brand} — brand research`)
  lines.push(`_${new Date(r.createdAt).toLocaleString()} · ${r.mode} mode_`)
  lines.push('')

  if (r.snapshot) {
    const s = r.snapshot
    lines.push('## Brand snapshot')
    if (s.name) lines.push(`**${s.name}**`)
    if (s.tagline) lines.push(`_${s.tagline}_`)
    if (s.description) lines.push(s.description)
    const kv: Array<[string, string | undefined]> = [
      ['Industry', s.industry],
      ['Founded', s.founded],
      ['HQ', s.headquarters],
      ['Size', s.size],
      ['Business model', s.businessModel],
      ['Target market', s.targetMarket],
      ['Funding', s.funding],
      ['Website', s.website],
    ]
    kv.forEach(([k, v]) => v && lines.push(`- **${k}:** ${v}`))
    if (s.leadership?.length)
      lines.push(`- **Leadership:** ${s.leadership.join('; ')}`)
    if (s.products?.length)
      lines.push(`- **Products:** ${s.products.join(', ')}`)
    if (s.colors?.length)
      lines.push(`- **Colors:** ${s.colors.map((c) => c.hex).join(', ')}`)
    if (s.fonts?.length) lines.push(`- **Fonts:** ${s.fonts.join(', ')}`)
    if (s.socials?.length) lines.push(`- **Socials:** ${s.socials.join(', ')}`)
    lines.push('')
  }

  if (r.report) {
    lines.push(r.report.trim())
    lines.push('')
  }

  if (r.citations?.length) {
    lines.push('## Sources')
    sourcesBlock(lines, r.citations)
  }

  if (r.competitorReport) {
    lines.push('## Competitive intelligence')
    lines.push(r.competitorReport.trim())
    lines.push('')
    if (r.competitorCitations?.length) {
      lines.push('### Competitor sources')
      sourcesBlock(lines, r.competitorCitations)
    }
  }

  return lines.join('\n').trim()
}

// Trigger a browser download of text content.
export function downloadFile(
  filename: string,
  content: string,
  type = 'text/markdown',
) {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export function slugify(s: string): string {
  return (
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'report'
  )
}
