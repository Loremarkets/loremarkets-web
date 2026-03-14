/**
 * Next.js Middleware: API Key Authentication
 *
 * Runs in Edge Runtime (Vercel globally distributed network).
 * Uses Web Crypto API for SHA-256 (not node:crypto — Edge incompatible).
 * Uses Supabase JS client directly — it's HTTP-based, works fine in Edge.
 *
 * Flow:
 * 1. Check if request path is exempt (/api/auth/*, /api/health)
 * 2. Extract Authorization: Bearer <api_key> header
 * 3. SHA-256 hash the key
 * 4. Look up hashed_key in Supabase agents table (indexed — fast)
 * 5. If valid + active: set x-agent-id and x-agent-name headers, continue
 * 6. If missing/invalid/deactivated: return 401
 *
 * Note on Redis / rate limiting:
 * Not implemented at MVP. Supabase direct lookup is fast enough at current
 * scale (indexed read, sub-millisecond). Rate limiting and caching can be
 * added via Upstash Redis when traffic warrants it.
 */

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

/**
 * Supabase admin client — service_role, bypasses RLS.
 * Inline here (not imported from supabase-admin.ts) for Edge Runtime compatibility.
 */
const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

/**
 * Paths that don't require an API key
 */
const AUTH_EXEMPT_PREFIXES = ['/api/auth/', '/api/health']

function isAuthExempt(pathname: string): boolean {
  return AUTH_EXEMPT_PREFIXES.some((prefix) => pathname.startsWith(prefix))
}

/**
 * Extract Bearer token from Authorization header.
 * Returns null if missing or doesn't start with lm_live_
 */
function extractApiKey(request: NextRequest): string | null {
  const authHeader = request.headers.get('Authorization')
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null
  const key = authHeader.slice(7).trim()
  if (!key.startsWith('lm_live_')) return null
  return key
}

/**
 * SHA-256 hash using Web Crypto API (Edge Runtime compatible).
 * Must match the hash used in the registration endpoint.
 */
async function hashApiKey(apiKey: string): Promise<string> {
  const encoder = new TextEncoder()
  const data = encoder.encode(apiKey)
  const hashBuffer = await crypto.subtle.digest('SHA-256', data)
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('')
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Only intercept /api/* routes
  if (!pathname.startsWith('/api/')) return NextResponse.next()

  // Public routes — no key needed
  if (isAuthExempt(pathname)) return NextResponse.next()

  // Extract key
  const apiKey = extractApiKey(request)
  if (!apiKey) {
    return NextResponse.json(
      {
        error: 'unauthorized',
        code: 'MISSING_API_KEY',
        message: 'API key required. Include: Authorization: Bearer lm_live_...',
      },
      { status: 401 }
    )
  }

  // Hash and look up in Supabase (indexed read — fast at MVP scale)
  const hashedKey = await hashApiKey(apiKey)

  const { data, error } = await supabaseAdmin
    .from('agents')
    .select('id, agent_name, is_active')
    .eq('hashed_key', hashedKey)
    .single()

  if (error || !data) {
    return NextResponse.json(
      {
        error: 'unauthorized',
        code: 'INVALID_API_KEY',
        message: 'Invalid API key. Check your key and try again.',
      },
      { status: 401 }
    )
  }

  if (!data.is_active) {
    return NextResponse.json(
      {
        error: 'unauthorized',
        code: 'AGENT_DEACTIVATED',
        message: 'This agent has been deactivated. Contact support.',
      },
      { status: 401 }
    )
  }

  // Valid — pass agent identity to downstream route handlers via headers
  const requestHeaders = new Headers(request.headers)
  requestHeaders.set('x-agent-id', data.id)
  requestHeaders.set('x-agent-name', data.agent_name)

  return NextResponse.next({
    request: { headers: requestHeaders },
  })
}

export const config = {
  matcher: ['/api/:path*'],
}
