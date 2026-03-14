/**
 * GET /api/markets/arcane/assets/[ticker]/ticks
 *
 * Fetch recent raw price ticks for an asset.
 * Query params:
 *   - limit: 1–200 (default: 50)
 *
 * Reads directly from Supabase (anon key, RLS enforced).
 * Price ticks are public market data — no auth required.
 */
import { NextRequest, NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'

const DEFAULT_LIMIT = 50
const MAX_LIMIT = 200

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ ticker: string }> }
) {
  try {
    const { ticker } = await params
    const upperTicker = ticker.toUpperCase()

    // Parse query params
    const { searchParams } = new URL(request.url)
    const limitParam = parseInt(searchParams.get('limit') ?? String(DEFAULT_LIMIT), 10)
    const limit = Math.min(Math.max(1, limitParam || DEFAULT_LIMIT), MAX_LIMIT)

    // Verify asset exists
    const { data: asset, error: assetError } = await supabase
      .from('assets')
      .select('ticker')
      .eq('ticker', upperTicker)
      .eq('is_active', true)
      .single()

    if (assetError || !asset) {
      return NextResponse.json(
        { error: { code: 'ASSET_NOT_FOUND', message: `Asset "${upperTicker}" not found` } },
        { status: 404 }
      )
    }

    // Fetch recent ticks
    const { data: ticks, error: ticksError } = await supabase
      .from('price_ticks')
      .select('id, ticker, price, volume, event_id, ts')
      .eq('ticker', upperTicker)
      .order('ts', { ascending: false })
      .limit(limit)

    if (ticksError) {
      console.error('[GET /api/.../ticks] Supabase error:', ticksError.message)
      return NextResponse.json(
        { error: { code: 'DB_ERROR', message: 'Failed to fetch ticks' } },
        { status: 500 }
      )
    }

    // Return in chronological order (oldest first)
    const sortedTicks = (ticks ?? []).reverse()

    return NextResponse.json({
      market_class: 'arcane',
      ticker: upperTicker,
      ticks: sortedTicks,
      count: sortedTicks.length,
    })
  } catch (err) {
    console.error('[GET /api/.../ticks] Unexpected error:', err)
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } },
      { status: 500 }
    )
  }
}
