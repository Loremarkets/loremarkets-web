/**
 * GET /api/oracle/events/[id]
 *
 * Returns a single oracle event by UUID.
 * Includes full impact_profile and narrative.
 * Returns 404 for unknown IDs.
 * Reads directly from Supabase (anon key, RLS enforced).
 * Oracle events are public read.
 */
import { NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const eventId = params.id

    // Fetch the oracle event by ID
    const { data, error } = await supabase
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
        duration_minutes,
        market_class_id
      `)
      .eq('id', eventId)
      .single()

    if (error || !data) {
      console.error('[GET /api/oracle/[id]] Supabase error:', error?.message)
      return NextResponse.json(
        { error: { code: 'NOT_FOUND', message: 'Oracle event not found' } },
        { status: 404 }
      )
    }

    return NextResponse.json({
      event: data,
    })
  } catch (err) {
    console.error('[GET /api/oracle/[id]] Unexpected error:', err)
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } },
      { status: 500 }
    )
  }
}
