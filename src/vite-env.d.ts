/// <reference types="vite/client" />

// ---------------------------------------------------------------------------
// KOKO — Vite environment typing
// Types the Supabase env vars used in `src/lib/supabase.ts`. Both the
// `NEXT_PUBLIC_*` names (as specified) and Vite-style `VITE_*` aliases are
// declared; `vite.config.ts` exposes both prefixes.
// ---------------------------------------------------------------------------
interface ImportMetaEnv {
  readonly NEXT_PUBLIC_SUPABASE_URL?: string
  readonly NEXT_PUBLIC_SUPABASE_ANON_KEY?: string
  readonly VITE_SUPABASE_URL?: string
  readonly VITE_SUPABASE_ANON_KEY?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
