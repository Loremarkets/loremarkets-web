/**
 * GET /api/markets
 *
 * List all active market classes.
 * Reads directly from Supabase (anon key, RLS enforced).
 * Market classes are public — no auth required.
 */
import { NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'

export async function GET() {
  try {
    const { data, error } = await supabase
      .from('market_classes')
      .select('id, name, display_name, description, is_active, launched_at, config')
      .eq('is_active', true)
      .order('launched_at', { ascending: true })

    if (error) {
      console.error('[GET /api/markets] Supabase error:', error.message)
      return NextResponse.json(
        { error: { code: 'DB_ERROR', message: 'Failed to fetch markets' } },
        { status: 500 }
      )
    }

    return NextResponse.json({
      markets: data ?? [],
      count: data?.length ?? 0,
    })
  } catch (err) {
    console.error('[GET /api/markets] Unexpected error:', err)
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } },
      { status: 500 }
    )
  }
}
