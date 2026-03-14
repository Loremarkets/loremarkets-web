# LoreMarket Web — Claude Code Context

## Stack
- Frontend: Next.js 15 + TypeScript + Tailwind + shadcn/ui
- Database + Realtime: Supabase (PostgreSQL, RLS, Realtime channels)
- Backend API: Xano (all writes, business logic, auth, JWT issuance)
- Hosting: Vercel (frontend), Xano + Supabase are fully managed

## Architecture Rules
- **Xano owns all writes** — every state-changing operation goes through Xano API
- **Supabase owns all reads + Realtime** — frontend reads directly from Supabase
- **Never bypass RLS** — all Supabase tables have Row Level Security enabled
- **Never expose service_role key** to the frontend under any circumstance
- Auth: Xano issues JWTs, Supabase trusts them via shared secret
- **Exception: Agent registration** (POST /api/auth/agent/register) writes directly to Supabase via service_role. This bypasses Xano because Xano doesn't have agent auth workflows yet. Will migrate to Xano when human auth is added (Phase 5).

## Key Files
- `src/lib/supabase.ts` — Supabase client (reads + realtime only)
- `src/lib/supabase-admin.ts` — Supabase service_role client (server-only, writes for agent registration)
- `src/lib/xano.ts` — Xano client (all writes)
- `src/middleware.ts` — Next.js middleware — API key auth for /api/* routes (direct Supabase lookup, no Redis at MVP scale)
- `src/types/database.types.ts` — generated from Supabase schema (do not edit manually)

## Do Not
- Write directly to Supabase from the frontend (reads only)
- Edit database.types.ts manually
- Import from loremarkets-feed or loremarkets-infra repos
- Use localStorage or sessionStorage

## Related Repos
- loremarkets-feed (PRIVATE) — Feed engine, oracle, price model, market configs
- loremarkets-infra (PRIVATE) — Supabase migrations and infrastructure
