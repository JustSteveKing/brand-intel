import { Outlet, createFileRoute, redirect } from '@tanstack/react-router'
import { getSession } from '@/lib/server/session'

// Pathless layout that guards every child route. Children live in
// `src/routes/_authed/` and render at their path minus the `_authed` segment.
export const Route = createFileRoute('/_authed')({
  beforeLoad: async () => {
    const session = await getSession()
    if (!session?.user) {
      throw redirect({ to: '/login' })
    }
    return { user: session.user }
  },
  component: Outlet,
})
