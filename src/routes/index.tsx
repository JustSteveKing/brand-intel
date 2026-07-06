import { Link, createFileRoute } from '@tanstack/react-router'
import {
  ArrowRight,
  FileSearch,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'

export const Route = createFileRoute('/')({ component: Home })

const features = [
  {
    icon: ShieldCheck,
    title: 'Due-diligence',
    body: 'Legitimacy, ownership, funding, legal issues and controversies — surfaced and cited.',
  },
  {
    icon: Search,
    title: 'Live web research',
    body: 'Tabstack agents read live sources and cite every claim. No stale index.',
  },
  {
    icon: Sparkles,
    title: 'Saved & shareable',
    body: 'Every report is stored to your account. Revisit, export or share read-only.',
  },
]

const steps = [
  {
    n: '01',
    title: 'Name a brand',
    body: 'Enter any company and an optional focus.',
  },
  {
    n: '02',
    title: 'Agents research',
    body: 'Tabstack reads the live web and cites sources.',
  },
  {
    n: '03',
    title: 'Read & share',
    body: 'Get a structured, cited report to keep or share.',
  },
]

function Home() {
  return (
    <div className="flex flex-col gap-20">
      {/* Hero */}
      <section className="relative overflow-hidden pt-10 text-center sm:pt-16">
        <div
          aria-hidden
          className="from-brand/15 pointer-events-none absolute -top-32 left-1/2 -z-10 h-96 w-[42rem] -translate-x-1/2 rounded-full bg-gradient-to-b to-transparent blur-3xl"
        />
        <Badge variant="brand" className="mx-auto">
          <Sparkles className="size-3" /> Powered by tabstack.ai
        </Badge>
        <h1 className="mx-auto mt-5 max-w-3xl text-4xl font-bold tracking-tight text-balance sm:text-6xl">
          Know the brand <span className="text-brand">before you commit</span>
        </h1>
        <p className="text-muted-foreground mx-auto mt-5 max-w-2xl text-lg text-pretty">
          Run brand due-diligence and awareness research in minutes. Enter a
          company, get a cited report you can trust — every claim linked to its
          source.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Button asChild size="lg">
            <Link to="/register">
              Get started <ArrowRight className="size-4" />
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link to="/login">Log in</Link>
          </Button>
        </div>
      </section>

      {/* Features */}
      <section className="grid gap-4 sm:grid-cols-3">
        {features.map((f) => (
          <Card
            key={f.title}
            className="hover:border-brand/40 gap-3 p-6 transition-colors"
          >
            <span className="bg-brand/10 text-brand flex h-10 w-10 items-center justify-center rounded-lg">
              <f.icon className="h-5 w-5" />
            </span>
            <h3 className="font-semibold">{f.title}</h3>
            <p className="text-muted-foreground text-sm">{f.body}</p>
          </Card>
        ))}
      </section>

      {/* How it works */}
      <section>
        <div className="mb-8 flex items-center justify-center gap-2 text-center">
          <FileSearch className="text-brand size-5" />
          <h2 className="text-2xl font-bold tracking-tight">How it works</h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          {steps.map((s) => (
            <div key={s.n} className="relative rounded-xl border p-6">
              <span className="text-brand/30 text-4xl font-bold">{s.n}</span>
              <h3 className="mt-2 font-semibold">{s.title}</h3>
              <p className="text-muted-foreground mt-1 text-sm">{s.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="bg-brand text-brand-foreground relative overflow-hidden rounded-2xl px-8 py-14 text-center">
        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Start your first brand report
        </h2>
        <p className="text-brand-foreground/80 mx-auto mt-2 max-w-lg">
          Free to try. Sign up and run a due-diligence report in under a minute.
        </p>
        <Button asChild size="lg" variant="secondary" className="mt-6">
          <Link to="/register">
            Get started <ArrowRight className="size-4" />
          </Link>
        </Button>
      </section>
    </div>
  )
}
