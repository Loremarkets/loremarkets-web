/**
 * GET /api/markets/arcane/assets/[ticker]/candles
 *
 * Fetch OHLCV candle data for an asset.
 * Query params:
 *   - interval: '1m' | '5m' | '15m' | '1h' | '4h' | '1d' (default: '5m')
 *   - limit:    1–500 (default: 100)
 *
 * Reads directly from Supabase (anon key, RLS enforced).
 * Candles are public market data — no auth required.
 */
import { NextRequest, NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'

const VALID_INTERVALS = ['1m', '5m', '15m', '1h', '4h', '1d'] as const
const DEFAULT_INTERVAL = '5m'
const DEFAULT_LIMIT = 100
const MAX_LIMIT = 500

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ ticker: string }> }
) {
  try {
    const { ticker } = await params
    const upperTicker = ticker.toUpperCase()

    // Parse query params
    const { searchParams } = new URL(request.url)
    const interval = searchParams.get('interval') ?? DEFAULT_INTERVAL
    const limitParam = parseInt(searchParams.get('limit') ?? String(DEFAULT_LIMIT), 10)
    const limit = Math.min(Math.max(1, limitParam || DEFAULT_LIMIT), MAX_LIMIT)

    // Validate interval
    if (!VALID_INTERVALS.includes(interval as typeof VALID_INTERVALS[number])) {
      return NextResponse.json(
        {
          error: {
            code: 'INVALID_INTERVAL',
            message: `Invalid interval "${interval}". Must be one of: ${VALID_INTERVALS.join(', ')}`,
          },
        },
        { status: 400 }
      )
    }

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

    // Fetch candles
    const { data: candles, error: candlesError } = await supabase
      .from('candles')
      .select('ticker, interval, open, high, low, close, volume, ts')
      .eq('ticker', upperTicker)
      .eq('interval', interval)
      .order('ts', { ascending: false })
      .limit(limit)

    if (candlesError) {
      console.error('[GET /api/.../candles] Supabase error:', candlesError.message)
      return NextResponse.json(
        { error: { code: 'DB_ERROR', message: 'Failed to fetch candles' } },
        { status: 500 }
      )
    }

    // Return in chronological order (oldest first)
    const sortedCandles = (candles ?? []).reverse()

    return NextResponse.json({
      market_class: 'arcane',
      ticker: upperTicker,
      interval,
      candles: sortedCandles,
      count: sortedCandles.length,
    })
  } catch (err) {
    console.error('[GET /api/.../candles] Unexpected error:', err)
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } },
      { status: 500 }
    )
  }
}
