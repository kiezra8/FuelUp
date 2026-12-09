import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL || 'https://vvobiljgcmctlyaldjpl.supabase.co'
const anonKey =
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZ2b2JpbGpnY21jdGx5YWxkanBsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYxNDY3ODMsImV4cCI6MjExMTcyMjc4M30._87BQmtf2P8N4zWvOWUDfhp9uTkhdv9Vj6ZwRyd2IiE'

export const supabase = createClient(url, anonKey, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  realtime: { params: { eventsPerSecond: 20 } },
})

/** Turn a Supabase/Postgres error into a readable sentence. */
export function errText(error) {
  if (!error) return ''
  const msg = error.message || String(error)
  if (/relation .* does not exist|Could not find the table|schema cache/i.test(msg)) {
    return 'The database is not set up yet. Run supabase/schema.sql in the Supabase SQL editor.'
  }
  if (/Bucket not found/i.test(msg)) {
    return 'Picture storage is not set up yet. Run supabase/schema.sql in the Supabase SQL editor.'
  }
  if (/Invalid login credentials/i.test(msg)) return 'Wrong e-mail or password.'
  if (/Email not confirmed/i.test(msg)) return 'Please confirm your e-mail first (check your inbox).'
  return msg
}
