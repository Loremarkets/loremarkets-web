import { createClient } from '@supabase/supabase-js'

/**
 * Supabase service_role client (server-only, for writes)
 *
 * This client uses the SUPABASE_SERVICE_ROLE_KEY, which bypasses RLS.
 * Use ONLY for trusted backend operations (agent registration, admin tasks).
 *
 * NEVER expose this key to the frontend.
 */
export const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)
