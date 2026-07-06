import { sql } from 'drizzle-orm'
import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'

// --- better-auth tables (JS keys are camelCase to match better-auth fields) ---

export const user = sqliteTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: integer('email_verified', { mode: 'boolean' })
    .notNull()
    .default(false),
  image: text('image'),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull(),
})

export const session = sqliteTable('session', {
  id: text('id').primaryKey(),
  expiresAt: integer('expires_at', { mode: 'timestamp' }).notNull(),
  token: text('token').notNull().unique(),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull(),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  userId: text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
})

export const account = sqliteTable('account', {
  id: text('id').primaryKey(),
  accountId: text('account_id').notNull(),
  providerId: text('provider_id').notNull(),
  userId: text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  accessToken: text('access_token'),
  refreshToken: text('refresh_token'),
  idToken: text('id_token'),
  accessTokenExpiresAt: integer('access_token_expires_at', {
    mode: 'timestamp',
  }),
  refreshTokenExpiresAt: integer('refresh_token_expires_at', {
    mode: 'timestamp',
  }),
  scope: text('scope'),
  password: text('password'),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull(),
})

export const verification = sqliteTable('verification', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: integer('expires_at', { mode: 'timestamp' }).notNull(),
  createdAt: integer('created_at', { mode: 'timestamp' }),
  updatedAt: integer('updated_at', { mode: 'timestamp' }),
})

// --- app tables ---

export type BrandColor = { name?: string; hex: string }

export type BrandSnapshot = {
  name?: string
  tagline?: string
  description?: string
  industry?: string
  website?: string
  socials?: Array<string>
  // Deep profile
  founded?: string
  headquarters?: string
  size?: string // employee count or range
  leadership?: Array<string> // "Name — Role"
  products?: Array<string>
  businessModel?: string
  targetMarket?: string
  funding?: string
  // Visual identity
  logoUrl?: string
  colors?: Array<BrandColor>
  fonts?: Array<string>
}

export type Citation = { url: string; claims: Array<string> }

export type SectionStatus =
  'pending' | 'complete' | 'error' | 'skipped' | 'cancelled'
export type SectionState = {
  status: SectionStatus
  durationMs?: number
  error?: string
}
export type SectionKey = 'main' | 'profile' | 'competitor' | 'reviews'
export type Sections = Record<SectionKey, SectionState>

// Heuristic trust signal (not a verdict) derived from the report + sources.
export type TrustScore = {
  score: number // 0-100
  positives: Array<string>
  negatives: Array<string>
}

// One brand due-diligence / awareness report per row.
export const researchReport = sqliteTable('research_report', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  userId: text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  brand: text('brand').notNull(),
  query: text('query').notNull(),
  mode: text('mode', { enum: ['fast', 'balanced'] })
    .notNull()
    .default('fast'),
  status: text('status', { enum: ['pending', 'complete', 'error'] })
    .notNull()
    .default('pending'),
  report: text('report'), // markdown answer
  citations: text('citations', { mode: 'json' }).$type<
    Array<{ url: string; claims: Array<string> }>
  >(),
  // Live phase label while status = 'pending' (e.g. "Searching the web…").
  progress: text('progress'),
  // Best-effort structured profile + visual identity of the brand's site.
  snapshot: text('snapshot', { mode: 'json' }).$type<BrandSnapshot>(),
  // Competitive-intelligence report (markdown) + its sources.
  competitorReport: text('competitor_report'),
  competitorCitations: text('competitor_citations', {
    mode: 'json',
  }).$type<Array<Citation>>(),
  // Reviews & reputation report (markdown) + its sources.
  reviewReport: text('review_report'),
  reviewCitations: text('review_citations', {
    mode: 'json',
  }).$type<Array<Citation>>(),
  // Heuristic trust signal computed from the main report.
  trust: text('trust', { mode: 'json' }).$type<TrustScore>(),
  // Per-analysis status/timing/cost (main, profile, competitor, reviews).
  sections: text('sections', { mode: 'json' }).$type<Sections>(),
  // Random token; when set, the report is publicly readable at /share/<id>.
  shareId: text('share_id').unique(),
  error: text('error'),
  createdAt: integer('created_at', { mode: 'timestamp' })
    .notNull()
    .default(sql`(unixepoch())`),
  updatedAt: integer('updated_at', { mode: 'timestamp' })
    .notNull()
    .default(sql`(unixepoch())`),
})

export type ResearchReport = typeof researchReport.$inferSelect
