import { useNavigate } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { Command } from 'cmdk'
import * as Dialog from '@radix-ui/react-dialog'
import { useTheme } from 'next-themes'
import {
  FileText,
  LayoutDashboard,
  Moon,
  Plus,
  Search,
  Sun,
} from 'lucide-react'
import { searchReports } from '@/lib/server/research'

type Result = { id: string; brand: string; status: string }

export function CommandPalette() {
  const navigate = useNavigate()
  const { resolvedTheme, setTheme } = useTheme()
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [results, setResults] = useState<Array<Result>>([])

  // ⌘K / Ctrl+K toggles the palette.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        setOpen((o) => !o)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  // Debounced server-side full-text search.
  useEffect(() => {
    if (q.trim().length < 2) {
      setResults([])
      return
    }
    const t = setTimeout(() => {
      searchReports({ data: q })
        .then(setResults)
        .catch(() => setResults([]))
    }, 200)
    return () => clearTimeout(t)
  }, [q])

  function go(fn: () => void) {
    setOpen(false)
    setQ('')
    fn()
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-muted-foreground hover:bg-accent hover:text-foreground flex items-center gap-2 rounded-md border px-2.5 py-1.5 text-sm"
      >
        <Search className="size-4" />
        <span className="hidden sm:inline">Search…</span>
        <kbd className="bg-muted hidden rounded px-1.5 text-xs sm:inline">
          ⌘K
        </kbd>
      </button>

      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm" />
          <Dialog.Content
            aria-describedby={undefined}
            className="bg-popover fixed top-[20%] left-1/2 z-50 w-[92vw] max-w-lg -translate-x-1/2 overflow-hidden rounded-xl border shadow-2xl"
          >
            <Dialog.Title className="sr-only">Command palette</Dialog.Title>
            <Command shouldFilter={false} className="w-full">
              <div className="flex items-center gap-2 border-b px-3">
                <Search className="text-muted-foreground size-4" />
                <Command.Input
                  autoFocus
                  value={q}
                  onValueChange={setQ}
                  placeholder="Search reports or jump to…"
                  className="placeholder:text-muted-foreground flex-1 bg-transparent py-3 text-sm outline-none"
                />
              </div>
              <Command.List className="max-h-80 overflow-y-auto p-2">
                <Command.Empty className="text-muted-foreground py-6 text-center text-sm">
                  No matches.
                </Command.Empty>

                <Command.Group>
                  <Item
                    onSelect={() => go(() => navigate({ to: '/research/new' }))}
                  >
                    <Plus className="size-4" /> New research
                  </Item>
                  <Item
                    onSelect={() => go(() => navigate({ to: '/dashboard' }))}
                  >
                    <LayoutDashboard className="size-4" /> Dashboard
                  </Item>
                  <Item
                    onSelect={() =>
                      go(() =>
                        setTheme(resolvedTheme === 'dark' ? 'light' : 'dark'),
                      )
                    }
                  >
                    {resolvedTheme === 'dark' ? (
                      <Sun className="size-4" />
                    ) : (
                      <Moon className="size-4" />
                    )}{' '}
                    Toggle theme
                  </Item>
                </Command.Group>

                {results.length > 0 && (
                  <Command.Group
                    heading="Reports"
                    className="text-muted-foreground [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs"
                  >
                    {results.map((r) => (
                      <Item
                        key={r.id}
                        onSelect={() =>
                          go(() =>
                            navigate({
                              to: '/research/$id',
                              params: { id: r.id },
                            }),
                          )
                        }
                      >
                        <FileText className="size-4" /> {r.brand}
                      </Item>
                    ))}
                  </Command.Group>
                )}
              </Command.List>
            </Command>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  )
}

function Item({
  children,
  onSelect,
}: {
  children: React.ReactNode
  onSelect: () => void
}) {
  return (
    <Command.Item
      onSelect={onSelect}
      className="data-[selected=true]:bg-accent flex cursor-pointer items-center gap-2 rounded-md px-2 py-2 text-sm"
    >
      {children}
    </Command.Item>
  )
}
