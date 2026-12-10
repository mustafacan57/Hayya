import { createClient, SupabaseClient } from '@supabase/supabase-js';
import Storage from 'expo-sqlite/kv-store';
import { AppState, Platform } from 'react-native';

/**
 * Supabase bağlantısı. EXPO_PUBLIC_SUPABASE_URL ve EXPO_PUBLIC_SUPABASE_ANON_KEY (.env) yoksa
 * uygulama tamamen yerel çalışır: arkadaş ekranları örnek veriyle, yarışma cihazdaki sorularla.
 */
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

export const supabase: SupabaseClient | null =
  url && anonKey
    ? createClient(url, anonKey, {
        auth: {
          storage: Storage,
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: false,
        },
      })
    : null;

export const serverEnabled = supabase !== null;

if (supabase && Platform.OS !== 'web') {
  // Uygulama ön plandayken oturum yenilenir, arka planda durur (Supabase'in RN önerisi).
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}

let pending: Promise<string | null> | null = null;

/** Oturum yoksa anonim hesap açar. Hesap bağlama (Apple/Google/e-posta) 7. aşamada. */
export function ensureSession(): Promise<string | null> {
  if (!supabase) return Promise.resolve(null);
  if (!pending) {
    pending = (async () => {
      const { data } = await supabase.auth.getSession();
      if (data.session) return data.session.user.id;
      const { data: signed, error } = await supabase.auth.signInAnonymously();
      if (error) throw error;
      return signed.user?.id ?? null;
    })().finally(() => {
      pending = null;
    });
  }
  return pending;
}
