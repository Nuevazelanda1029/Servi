import 'react-native-url-polyfill/auto';
import 'expo-sqlite/localStorage/install';
import { AppState } from 'react-native';
import { createClient } from '@supabase/supabase-js';

// PEGA AQUÍ TUS DOS DATOS (en Supabase: botón "Connect").
// Usa la clave "publishable" (empieza con sb_publishable_).
// NUNCA pongas aquí la clave secreta.
const SUPABASE_URL = 'https://vzpkwgxbkvhertgqzqqo.supabase.co';
const SUPABASE_KEY = 'sb_publishable_hOB-xuGDEbquyPzJaYS0hA_7Hrd5jyd';

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: {
    storage: localStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// Mantiene la sesión activa mientras la app está abierta
AppState.addEventListener('change', (estado) => {
  if (estado === 'active') supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});