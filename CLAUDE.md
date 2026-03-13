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

## Key Files
- `src/lib/supabase.ts` — Supabase client (reads + realtime only)
- `src/lib/xano.ts` — Xano client (all writes)
- `src/types/database.types.ts` — generated from Supabase schema (do not edit manually)

## Do Not
- Write directly to Supabase from the frontend (reads only)
- Edit database.types.ts manually
- Import from loremarkets-feed or loremarkets-infra repos
- Use localStorage or sessionStorage

## Related Repos
- loremarkets-feed (PRIVATE) — Feed engine, oracle, price model, market configs
- loremarkets-infra (PRIVATE) — Supabase migrations and infrastructure
