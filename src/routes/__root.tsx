import {
  HeadContent,
  Link,
  Scripts,
  createRootRoute,
  useRouter,
} from '@tanstack/react-router'
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools'
import { TanStackDevtools } from '@tanstack/react-devtools'

import { ThemeProvider } from 'next-themes'
import { useState } from 'react'
import { Menu, X } from 'lucide-react'
import appCss from '../styles.css?url'
import { Button } from '@/components/ui/button'
import { Toaster } from '@/components/ui/sonner'
import { ThemeToggle } from '@/components/theme-toggle'
import { BrandMark } from '@/components/brand-mark'
import { CommandPalette } from '@/components/command-palette'
import { signOut, useSession } from '@/lib/auth-client'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'Brand Intel — brand due-diligence & awareness' },
    ],
    links: [{ rel: 'stylesheet', href: appCss }],
  }),
  shellComponent: RootDocument,
  notFoundComponent: NotFound,
})

function NotFound() {
  return (
    <div className="py-24 text-center">
      <p className="text-brand text-sm font-semibold">404</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight">Page not found</h1>
      <p className="text-muted-foreground mt-2">
        That page doesn’t exist or has moved.
      </p>
      <Button asChild className="mt-6">
        <Link to="/">Back home</Link>
      </Button>
    </div>
  )
}

function Nav() {
  const { data: session, isPending } = useSession()
  const router = useRouter()
  const [menuOpen, setMenuOpen] = useState(false)
  const authed = !!session?.user

  const close = () => setMenuOpen(false)
  const links = isPending ? null : authed ? (
    <>
      <Button variant="ghost" size="sm" asChild onClick={close}>
        <Link to="/dashboard">Dashboard</Link>
      </Button>
      <Button size="sm" asChild onClick={close}>
        <Link to="/research/new">New research</Link>
      </Button>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => {
          close()
          signOut().then(() => router.navigate({ to: '/' }))
        }}
      >
        Sign out
      </Button>
    </>
  ) : (
    <>
      <Button variant="ghost" size="sm" asChild onClick={close}>
        <Link to="/login">Log in</Link>
      </Button>
      <Button size="sm" asChild onClick={close}>
        <Link to="/register">Sign up</Link>
      </Button>
    </>
  )

  return (
    <header className="bg-background/80 sticky top-0 z-40 border-b backdrop-blur">
      <nav className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
        <Link to="/" className="transition-opacity hover:opacity-80">
          <BrandMark />
        </Link>
        <div className="flex items-center gap-2 text-sm">
          {authed && <CommandPalette />}
          <ThemeToggle />
          <div className="hidden items-center gap-2 sm:flex">{links}</div>
          <Button
            variant="ghost"
            size="icon"
            className="sm:hidden"
            aria-label="Menu"
            onClick={() => setMenuOpen((o) => !o)}
          >
            {menuOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </Button>
        </div>
      </nav>
      {menuOpen && (
        <div className="flex flex-col items-stretch gap-2 border-t px-6 py-3 sm:hidden">
          {links}
        </div>
      )}
    </header>
  )
}

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body className="antialiased">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <Nav />
          <main className="mx-auto min-h-[calc(100vh-8rem)] max-w-5xl px-6 py-10">
            {children}
          </main>
          <footer className="text-muted-foreground border-t py-6 text-center text-xs">
            BrandIntel · brand due-diligence powered by{' '}
            <a
              href="https://tabstack.ai"
              target="_blank"
              rel="noreferrer"
              className="hover:text-foreground underline underline-offset-2"
            >
              tabstack.ai
            </a>
          </footer>
          <Toaster richColors position="top-center" />
          <TanStackDevtools
            config={{ position: 'bottom-right' }}
            plugins={[
              {
                name: 'Tanstack Router',
                render: <TanStackRouterDevtoolsPanel />,
              },
            ]}
          />
        </ThemeProvider>
        <Scripts />
      </body>
    </html>
  )
}
