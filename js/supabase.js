import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/+esm';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';
export const db = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { flowType: 'pkce' } });
