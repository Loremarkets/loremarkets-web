/**
 * GET /api/markets/arcane/assets
 *
 * List all assets for the Arcane market with current prices.
 * Reads directly from Supabase (anon key, RLS enforced).
 * Assets are public market data — no auth required.
 */
import { NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'

export async function GET() {
  try {
    // First resolve the Arcane market class ID
    const { data: market, error: marketError } = await supabase
      .from('market_classes')
      .select('id')
      .eq('name', 'arcane')
      .single()

    if (marketError || !market) {
      return NextResponse.json(
        { error: { code: 'MARKET_NOT_FOUND', message: 'Arcane market class not found' } },
        { status: 404 }
      )
    }

    // Fetch all active assets for this market
    const { data: assets, error: assetsError } = await supabase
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
        event_sensitivity,
        is_active,
        updated_at
      `)
      .eq('market_class_id', market.id)
      .eq('is_active', true)
      .order('ticker', { ascending: true })

    if (assetsError) {
      console.error('[GET /api/markets/arcane/assets] Supabase error:', assetsError.message)
      return NextResponse.json(
        { error: { code: 'DB_ERROR', message: 'Failed to fetch assets' } },
        { status: 500 }
      )
    }

    return NextResponse.json({
      market_class: 'arcane',
      assets: assets ?? [],
      count: assets?.length ?? 0,
    })
  } catch (err) {
    console.error('[GET /api/markets/arcane/assets] Unexpected error:', err)
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } },
      { status: 500 }
    )
  }
}
