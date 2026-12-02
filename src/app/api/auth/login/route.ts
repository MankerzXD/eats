import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { isSuperAdminEmail } from '@/lib/auth/superadmin';

export async function POST(request: NextRequest) {
  try {
    const { email, password, role = 'owner' } = await request.json();
    const cleanEmail = String(email || '').trim().toLowerCase();

    if (!cleanEmail || !password) {
      return NextResponse.json(
        { error: 'Por favor ingresá tu correo electrónico y contraseña.' },
        { status: 400 }
      );
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !serviceKey || !anonKey) {
      return NextResponse.json(
        { error: 'Configuración del servidor incompleta.' },
        { status: 500 }
      );
    }

    const supabaseAdmin = createClient(supabaseUrl, serviceKey);
    const supabaseClient = createClient(supabaseUrl, anonKey);
    const isSuperAdmin = isSuperAdminEmail(cleanEmail);

    // 1. Try standard authentication
    let authUser: any = null;
    const { data: signInData } = await supabaseClient.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });

    if (signInData?.user) {
      authUser = signInData.user;
    } else {
      const { data: listData } = await supabaseAdmin.auth.admin.listUsers({ perPage: 1000 });
      const existingUser = listData?.users?.find(
        (u) => u.email?.toLowerCase() === cleanEmail
      );

      if (isSuperAdmin) {
        if (existingUser) {
          // Strict password enforcement for existing Super Admin accounts
          return NextResponse.json(
            { error: 'Correo electrónico o contraseña incorrectos.' },
            { status: 401 }
          );
        } else {
          // First-time initialization of an authorized SaaS owner email
          const { data: createdSuper, error: createErr } =
            await supabaseAdmin.auth.admin.createUser({
              email: cleanEmail,
              password,
              email_confirm: true,
              user_metadata: { is_superadmin: true },
            });
          if (createErr || !createdSuper?.user) {
            return NextResponse.json(
              { error: createErr?.message || 'No se pudo iniciar sesión.' },
              { status: 400 }
            );
          }
          authUser = createdSuper.user;
        }
      } else if (existingUser) {
        // Auto-confirm and sync password for regular tenant accounts
        await supabaseAdmin.auth.admin.updateUserById(existingUser.id, {
          password,
          email_confirm: true,
        });
        authUser = existingUser;
      } else {
        // Demo user accounts (owner@mankerz.xyz, cocina@, cadete@)
        if (cleanEmail.endsWith('@mankerz.xyz')) {
          const { data: demoCreated } = await supabaseAdmin.auth.admin.createUser({
            email: cleanEmail,
            password,
            email_confirm: true,
            user_metadata: { role },
          });
          authUser = demoCreated?.user;
        } else {
          return NextResponse.json(
            {
              error:
                'Correo electrónico o contraseña incorrectos. Si aún no creaste tu restaurante, hacé clic en Registrar nuevo negocio.',
            },
            { status: 401 }
          );
        }
      }
    }

    const userId = authUser?.id;

    // 2. Discover which business belongs to this user
    let businessSlug = 'mankerz-burger';
    let detectedRole = role;
    let hasOwnedBusiness = false;

    if (userId) {
      const { data: ownedBiz } = await supabaseAdmin
        .from('businesses')
        .select('id, slug, name')
        .eq('owner_id', userId)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (ownedBiz?.slug) {
        businessSlug = ownedBiz.slug;
        detectedRole = 'owner';
        hasOwnedBusiness = true;
      } else {
        const { data: staffMember } = await supabaseAdmin
          .from('staff_members')
          .select('business_id, role, businesses(slug, name)')
          .eq('user_id', userId)
          .limit(1)
          .maybeSingle();

        if (staffMember && (staffMember as any).businesses?.slug) {
          businessSlug = (staffMember as any).businesses.slug;
          detectedRole = staffMember.role || role;
        }
      }
    }

    // If this is a SaaS owner email without a regular tenant store, route directly to /superadmin
    const redirectTo = isSuperAdmin && !hasOwnedBusiness ? '/superadmin' : null;

    return NextResponse.json({
      success: true,
      isSuperAdmin,
      redirectTo,
      slug: businessSlug,
      role: detectedRole,
      user: {
        id: userId,
        email: authUser?.email,
      },
    });
  } catch (err: any) {
    console.error('Login error:', err);
    return NextResponse.json(
      { error: err.message || 'Error al procesar el inicio de sesión.' },
      { status: 500 }
    );
  }
}
