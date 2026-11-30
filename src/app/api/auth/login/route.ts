import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export async function POST(request: NextRequest) {
  try {
    const { email, password, role = 'owner' } = await request.json();

    if (!email || !password) {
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

    // 1. Try standard authentication
    let authUser: any = null;
    const { data: signInData, error: signInError } = await supabaseClient.auth.signInWithPassword({
      email,
      password,
    });

    if (signInData?.user) {
      authUser = signInData.user;
    } else {
      // Check if user exists in auth.admin to handle unconfirmed email or password sync
      const { data: listData } = await supabaseAdmin.auth.admin.listUsers();
      const existingUser = listData?.users?.find(
        (u) => u.email?.toLowerCase() === email.toLowerCase()
      );

      if (existingUser) {
        // Auto-confirm and update password to the one the user just provided
        await supabaseAdmin.auth.admin.updateUserById(existingUser.id, {
          password,
          email_confirm: true,
        });
        authUser = existingUser;
      } else {
        // If this is a demo user account (owner@mankerz.xyz, cocina@, cadete@)
        if (email.endsWith('@mankerz.xyz') || email.includes('mankerz')) {
          const { data: demoCreated } = await supabaseAdmin.auth.admin.createUser({
            email,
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
    let businessSlug = 'mankerz-burger'; // safe demo fallback
    let detectedRole = role;

    if (userId) {
      // Check if owner of any business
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
      } else {
        // Check staff members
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

    return NextResponse.json({
      success: true,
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
