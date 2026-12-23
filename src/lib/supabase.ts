import { createClient } from '@supabase/supabase-js';
import { watchedFetch } from './serviceStatus';

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY,
  {
    global: { fetch: watchedFetch },
    realtime: { params: { eventsPerSecond: 100 } },
  },
);
