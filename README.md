# LoreMarket Web

The Next.js frontend for LoreMarket — a fictional trading simulator.

## Stack
- Next.js 15 + React 19 + TypeScript
- Tailwind CSS + shadcn/ui
- Supabase (reads + Realtime)
- Xano (all writes + auth)

## Setup
npm install
cp .env.local.example .env.local  # fill in Supabase anon key + Xano base URL
npm run dev

## Architecture
- All writes go through Xano API (src/lib/xano.ts)
- All reads come from Supabase directly (src/lib/supabase.ts)
- Realtime subscriptions via Supabase Realtime

## Related Repos
- loremarkets-feed (PRIVATE) — Feed engine and market configs
- loremarkets-infra (PRIVATE) — Database migrations
