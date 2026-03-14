/**
 * GET /api/markets/arcane/assets/[ticker]
 *
 * Get a single asset's detail by ticker symbol.
 * Reads directly from Supabase (anon key, RLS enforced).
 * Returns 404 for unknown tickers.
 */
import { NextRequest, NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ ticker: string }> }
) {
  try {
    const { ticker } = await params
    const upperTicker = ticker.toUpperCase()

    const { data: asset, error } = await supabase
      .from('assets')
      .select(`
        ticker,
        display_name,
        description,
        asset_type,
        base_price,
        current_price,
        tick_interval_seconds,
        price_floor,
        price_ceiling,
        max_tick_change,
        mean_reversion_target,
        last_target_update,
        event_sensitivity,
        config,
        is_active,
        updated_at
      `)
      .eq('ticker', upperTicker)
      .eq('is_active', true)
      .single()

    if (error || !asset) {
      return NextResponse.json(
        { error: { code: 'ASSET_NOT_FOUND', message: `Asset "${upperTicker}" not found` } },
        { status: 404 }
      )
    }

    return NextResponse.json({
      market_class: 'arcane',
      asset,
    })
  } catch (err) {
    console.error('[GET /api/markets/arcane/assets/[ticker]] Unexpected error:', err)
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } },
      { status: 500 }
    )
  }
}
