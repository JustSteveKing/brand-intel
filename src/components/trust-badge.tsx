import { Info, ShieldAlert, ShieldCheck, ShieldX } from 'lucide-react'
import { Card } from '@/components/ui/card'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import type { TrustScore } from '@/db/schema'

function band(score: number) {
  if (score >= 70)
    return {
      label: 'Low risk',
      cls: 'text-emerald-600 dark:text-emerald-400',
      bg: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
      Icon: ShieldCheck,
    }
  if (score >= 45)
    return {
      label: 'Some risk',
      cls: 'text-amber-600 dark:text-amber-400',
      bg: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
      Icon: ShieldAlert,
    }
  return {
    label: 'Elevated risk',
    cls: 'text-red-600 dark:text-red-400',
    bg: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300',
    Icon: ShieldX,
  }
}

// Compact pill (dashboard rows, headers).
export function TrustBadge({ trust }: { trust: TrustScore }) {
  const { bg, Icon } = band(trust.score)
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${bg}`}
    >
      <Icon className="size-3" /> Trust {trust.score}
    </span>
  )
}

// Detailed card (report + share pages).
export function TrustCard({ trust }: { trust: TrustScore }) {
  const b = band(trust.score)
  return (
    <Card className="mt-6 gap-3 p-6">
      <div className="flex items-center gap-4">
        <div className="flex flex-col items-center">
          <span className={`text-3xl font-bold ${b.cls}`}>{trust.score}</span>
          <span className="text-muted-foreground text-xs">/ 100</span>
        </div>
        <div>
          <p className="flex items-center gap-1.5 font-semibold">
            <b.Icon className={`size-4 ${b.cls}`} /> {b.label}
            <Tooltip>
              <TooltipTrigger
                aria-label="How the trust score works"
                className="text-muted-foreground hover:text-foreground"
              >
                <Info className="size-3.5" />
              </TooltipTrigger>
              <TooltipContent className="space-y-1.5">
                <p className="font-medium">Trust score (0–100)</p>
                <p className="text-muted-foreground">
                  A heuristic signal — not a verdict. It starts at a neutral
                  baseline and shifts with:
                </p>
                <ul className="text-muted-foreground list-disc space-y-0.5 pl-4">
                  <li>
                    <b>+ Source diversity</b> — more independent domains citing
                    the brand.
                  </li>
                  <li>
                    <b>+ Positive signals</b> — funding, awards, longevity,
                    partnerships.
                  </li>
                  <li>
                    <b>− Risk signals</b> — lawsuits, fraud, breaches,
                    controversy, complaints.
                  </li>
                </ul>
                <p className="text-muted-foreground">
                  70+ low risk · 45–69 some risk · under 45 elevated. Always
                  read the sources yourself.
                </p>
              </TooltipContent>
            </Tooltip>
          </p>
          <p className="text-muted-foreground text-xs">
            Heuristic signal from sources & report — not a verdict.
          </p>
        </div>
      </div>
      {/* Track */}
      <div className="bg-muted h-2 overflow-hidden rounded-full">
        <div
          className={`h-full rounded-full ${
            trust.score >= 70
              ? 'bg-emerald-500'
              : trust.score >= 45
                ? 'bg-amber-500'
                : 'bg-red-500'
          }`}
          style={{ width: `${trust.score}%` }}
        />
      </div>
      {(trust.positives.length > 0 || trust.negatives.length > 0) && (
        <div className="flex flex-wrap gap-1.5">
          {trust.positives.map((p) => (
            <span
              key={p}
              className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs text-emerald-700 capitalize dark:bg-emerald-950 dark:text-emerald-300"
            >
              +{p}
            </span>
          ))}
          {trust.negatives.map((n) => (
            <span
              key={n}
              className="rounded-full bg-red-100 px-2 py-0.5 text-xs text-red-700 capitalize dark:bg-red-950 dark:text-red-300"
            >
              !{n}
            </span>
          ))}
        </div>
      )}
    </Card>
  )
}
