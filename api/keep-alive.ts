import { createClient } from '@supabase/supabase-js';

// Supabase pauses free projects after about a week of low database activity.
// The daily cron in vercel.json calls this to run a few reads. Row-level
// security hides every row from it, so it only ever reports success or failure.
const TABLES = ['boards', 'cards'];
const ROUNDS = 3;

export async function GET() {
  const url = process.env.VITE_SUPABASE_URL;
  const key = process.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !key) {
    console.error('keep-alive: Supabase environment variables are missing');
    return respond(false);
  }

  const supabase = createClient(url, key, { auth: { persistSession: false } });

  for (let round = 0; round < ROUNDS; round++) {
    for (const table of TABLES) {
      const { error } = await supabase.from(table).select('id').limit(1);
      if (error) {
        console.error(`keep-alive: reading ${table} failed`, error);
        return respond(false);
      }
    }
  }

  return respond(true);
}

function respond(ok: boolean) {
  return Response.json(
    { ok },
    { status: ok ? 200 : 500, headers: { 'Cache-Control': 'no-store' } },
  );
}
