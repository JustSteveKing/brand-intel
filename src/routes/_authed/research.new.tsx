import { createFileRoute, useRouter } from '@tanstack/react-router'
import { useState } from 'react'
import { MessageSquareText, Radar, Swords, UserSearch } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { createReport } from '@/lib/server/research'

export const Route = createFileRoute('/_authed/research/new')({
  head: () => ({ meta: [{ title: 'New research · BrandIntel' }] }),
  component: NewResearch,
})

function NewResearch() {
  const router = useRouter()
  const [brand, setBrand] = useState('')
  const [angle, setAngle] = useState('')
  const [mode, setMode] = useState<'fast' | 'balanced'>('fast')
  const [profile, setProfile] = useState(true)
  const [competitor, setCompetitor] = useState(true)
  const [reviews, setReviews] = useState(true)
  const [loading, setLoading] = useState(false)

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    try {
      const { id } = await createReport({
        data: { brand, angle, mode, profile, competitor, reviews },
      })
      router.navigate({ to: '/research/$id', params: { id } })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Research failed')
      setLoading(false)
    }
  }

  return (
    <div className="mx-auto max-w-5xl">
      <Card>
        <CardHeader>
          <span className="bg-brand/10 text-brand mb-1 flex h-11 w-11 items-center justify-center rounded-xl">
            <Radar className="h-5 w-5" />
          </span>
          <CardTitle className="text-2xl">New brand research</CardTitle>
          <p className="text-muted-foreground text-sm">
            Tabstack reads the live web and returns a cited report. This can
            take a minute or two.
          </p>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} className="space-y-5">
            <div className="grid gap-2">
              <Label htmlFor="brand">Brand or company</Label>
              <Input
                id="brand"
                value={brand}
                required
                placeholder="e.g. Acme Corp"
                onChange={(e) => setBrand(e.target.value)}
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="angle">
                Focus{' '}
                <span className="text-muted-foreground font-normal">
                  (optional)
                </span>
              </Label>
              <Textarea
                id="angle"
                value={angle}
                rows={3}
                placeholder="e.g. reputation, legal issues, funding history, product quality…"
                onChange={(e) => setAngle(e.target.value)}
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="mode">Depth</Label>
              <Select
                value={mode}
                onValueChange={(v: string) => setMode(v as 'fast' | 'balanced')}
              >
                <SelectTrigger id="mode" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="fast">Fast — quick answer</SelectItem>
                  <SelectItem value="balanced">
                    Balanced — deeper, multi-source
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-2">
              <Label>Analyses</Label>
              <AnalysisToggle
                icon={<UserSearch className="size-4" />}
                title="Deep brand profile"
                desc="Company facts, leadership, colors, fonts & logo."
                checked={profile}
                onChange={setProfile}
              />
              <AnalysisToggle
                icon={<Swords className="size-4" />}
                title="Competitive intelligence"
                desc="Competitors, positioning & market landscape."
                checked={competitor}
                onChange={setCompetitor}
              />
              <AnalysisToggle
                icon={<MessageSquareText className="size-4" />}
                title="Reviews & reputation"
                desc="Customer sentiment, ratings, common complaints."
                checked={reviews}
                onChange={setReviews}
              />
            </div>

            <Button type="submit" disabled={loading} className="w-full">
              {loading ? 'Researching… hang tight' : 'Run research'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}

function AnalysisToggle({
  icon,
  title,
  desc,
  checked,
  onChange,
}: {
  icon: React.ReactNode
  title: string
  desc: string
  checked: boolean
  onChange: (v: boolean) => void
}) {
  return (
    <label
      className={`hover:bg-accent flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors ${
        checked ? 'border-brand/50 bg-brand/5' : ''
      }`}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="accent-brand mt-0.5 size-4"
      />
      <span className="flex-1">
        <span className="flex items-center gap-1.5 text-sm font-medium">
          {icon} {title}
        </span>
        <span className="text-muted-foreground text-xs">{desc}</span>
      </span>
    </label>
  )
}
