import { Loader2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'

const variantFor: Record<
  string,
  'success' | 'warning' | 'destructive' | 'secondary'
> = {
  complete: 'success',
  pending: 'warning',
  error: 'destructive',
}

export function StatusBadge({ status }: { status: string }) {
  return (
    <Badge variant={variantFor[status] ?? 'secondary'} className="capitalize">
      {status === 'pending' && <Loader2 className="animate-spin" />}
      {status}
    </Badge>
  )
}
