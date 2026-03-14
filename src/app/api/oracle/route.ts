/**
 * GET /api/oracle/events
 *
 * Returns active + recent oracle events (last 24h) with lore text.
 * Reads directly from Supabase (anon key, RLS enforced).
 * Oracle events are public read.
 *
 * Query params:
 * - ?status=active (optional: filter by status)
 * - ?market_class=arcane (optional: filter by market class)
 *
 * Returns max 50 events, sorted by fires_at DESC.
 */
import { NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const statusFilter = searchParams.get('status')
    const marketClass = searchParams.get('market_class')

    let marketClassId = null

    // Resolve market class ID if provided
    if (marketClass) {
      const { data: market, error: marketError } = await supabase
        .from('market_classes')
        .select('id')
        .eq('name', marketClass)
        .single()

      if (marketError || !market) {
        return NextResponse.json(
          { error: { code: 'MARKET_NOT_FOUND', message: `Market class "${marketClass}" not found` } },
          { status: 404 }
        )
      }

      marketClassId = market.id
    }

    // Fetch oracle events
    let query = supabase
      .from('oracle_events')
      .select(`
        id,
        event_def_id,
        act,
        severity,
        title,
        narrative,
        impact_profile,
        status,
        fires_at,
        duration_minutes
      `)
      .order('fires_at', { ascending: false })
      .limit(50)

    // Apply status filter if provided
    if (statusFilter) {
      query = query.eq('status', statusFilter)
    }

    // Apply market class filter if resolved
    if (marketClassId) {
      query = query.eq('market_class_id', marketClassId)
    }

    const { data, error } = await query

    if (error) {
      console.error('[GET /api/oracle/events] Supabase error:', error.message)
      return NextResponse.json(
        { error: { code: 'DB_ERROR', message: 'Failed to fetch oracle events' } },
        { status: 500 }
      )
    }

    return NextResponse.json({
      events: data ?? [],
      count: data?.length ?? 0,
    })
  } catch (err) {
    console.error('[GET /api/oracle/events] Unexpected error:', err)
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } },
      { status: 500 }
    )
  }
}
