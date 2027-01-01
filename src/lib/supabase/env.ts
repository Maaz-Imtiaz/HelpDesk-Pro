export function getSupabaseUrl(): string {
  const v = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!v) throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL. Add it to your environment (.env.local or Vercel project settings).");
  return v;
}

export function getSupabasePublishableKey(): string {
  const v = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!v) throw new Error("Missing NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY. Add it to your environment (.env.local or Vercel project settings).");
  return v;
}

export function getSupabaseSecretKey(): string {
  const v = process.env.SUPABASE_SECRET_KEY;
  if (!v) throw new Error("Missing SUPABASE_SECRET_KEY. This server-only key must be set in .env.local or Vercel project settings (never NEXT_PUBLIC_).");
  return v;
}

export function getSupabaseAnonKeyCompat(): string {
  // Support legacy naming for existing projects; prefer publishable key.
  return process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
}
