import { Radar } from 'lucide-react'
import { cn } from '@/lib/utils'

// Shared logo lockup: gradient glyph + wordmark. `iconOnly` for tight spots.
export function BrandMark({
  className,
  iconOnly = false,
}: {
  className?: string
  iconOnly?: boolean
}) {
  return (
    <span className={cn('flex items-center gap-2', className)}>
      <span className="from-brand to-brand/70 flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br text-white shadow-sm">
        <Radar className="h-4 w-4" />
      </span>
      {!iconOnly && (
        <span className="text-lg font-bold tracking-tight">
          Brand<span className="text-brand">Intel</span>
        </span>
      )}
    </span>
  )
}
