// Types for values Vite puts into the app when it runs or builds.

interface ImportMetaEnv {
  /** Your Supabase project's address, e.g. https://abcd.supabase.co (public, safe to share) */
  readonly VITE_SUPABASE_URL?: string
  /** Supabase "publishable" key (public, safe to share: the database's security rules protect the data) */
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string
}

/** True only during `npm run dev` on a computer that has data/private/my-family.json. Set in vite.config.ts. */
declare const __HAS_REAL_FAMILY__: boolean
