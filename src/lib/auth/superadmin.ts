import { createClient as createServerClient } from '@/lib/supabase/server';
import { createClient as createAdminClient } from '@supabase/supabase-js';
import { getAllowedSuperAdminEmails, isSuperAdminEmail } from '@/lib/auth/superadminEmails';

export { getAllowedSuperAdminEmails, isSuperAdminEmail };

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
