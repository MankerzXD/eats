import { createClient as createServerClient } from '@/lib/supabase/server';
import { createClient as createAdminClient } from '@supabase/supabase-js';

// Default SaaS owner emails (can also be extended via SUPER_ADMIN_EMAILS env var, comma-separated)
const DEFAULT_SUPER_ADMIN_EMAILS = [
  'mjsanchez@ucema.edu.ar',
  'sanchezmanuel397@gmail.com',
  'sanchezmanueldates@gmail.com',
];

export function getAllowedSuperAdminEmails(): string[] {
  const fromEnv = (process.env.SUPER_ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  return Array.from(new Set([...DEFAULT_SUPER_ADMIN_EMAILS, ...fromEnv]));
}

export function isSuperAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return getAllowedSuperAdminEmails().includes(email.trim().toLowerCase());
}

export function getSupabaseAdmin() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    throw new Error('Faltan variables de entorno de Supabase en el servidor.');
  }
  return createAdminClient(supabaseUrl, serviceKey);
}

export async function requireSuperAdmin() {
  const supabaseServer = await createServerClient();
  const {
    data: { user },
  } = await supabaseServer.auth.getUser();

  if (!user) {
    return {
      authorized: false as const,
      status: 401,
      error: 'Debés iniciar sesión con tu cuenta de Dueño del SaaS.',
    };
  }

  if (!isSuperAdminEmail(user.email)) {
    return {
      authorized: false as const,
      status: 403,
      error: 'Acceso denegado. Esta sección es exclusiva para el dueño de Mankerz Eats.',
    };
  }

  return {
    authorized: true as const,
    user,
    admin: getSupabaseAdmin(),
  };
}
