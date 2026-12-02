import { NextRequest, NextResponse } from 'next/server';
import { createClient as createAdminClient } from '@supabase/supabase-js';
import { createClient as createServerClient } from '@/lib/supabase/server';
import { sendStaffInviteEmail } from '@/lib/email/resend';
import { isValidUUID } from '@/lib/utils/format';

function getSupabaseAdmin() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    throw new Error('Faltan variables de entorno de Supabase en el servidor.');
  }
  return createAdminClient(supabaseUrl, serviceKey);
}

async function authorizeOwner(businessId: string) {
  const supabaseServer = await createServerClient();
  const {
    data: { user },
  } = await supabaseServer.auth.getUser();

  if (!user) {
    return { authorized: false, status: 401, error: 'Debés iniciar sesión para gestionar el equipo.' };
  }

  const admin = getSupabaseAdmin();

  const { data: business } = await admin
    .from('businesses')
    .select('id, name, slug, owner_id')
    .eq('id', businessId)
    .maybeSingle();

  if (!business) {
    return { authorized: false, status: 404, error: 'Negocio no encontrado.' };
  }

  // Allow official business owner, owner in staff_members, or demo owner on demo stores
  let isOwner = business.owner_id === user.id;

  if (!isOwner) {
    const { data: membership } = await admin
      .from('staff_members')
      .select('role')
      .eq('business_id', businessId)
      .eq('user_id', user.id)
      .maybeSingle();

    if (membership?.role === 'owner') {
      isOwner = true;
    }
  }

  if (!isOwner && (business.slug === 'mankerz-burger' || business.slug === 'mankerz-cafe') && user.email === 'owner@mankerz.xyz') {
    isOwner = true;
  }

  if (!isOwner) {
    return { authorized: false, status: 403, error: 'Solo el dueño puede administrar el equipo.' };
  }

  return { authorized: true, user, business, admin };
}

export async function GET(request: NextRequest) {
  try {
    const businessId = request.nextUrl.searchParams.get('businessId');
    if (!businessId || !isValidUUID(businessId)) {
      return NextResponse.json({ staff: [] });
    }

    const auth = await authorizeOwner(businessId);
    if (!auth.authorized || !auth.admin) {
      return NextResponse.json({ error: auth.error }, { status: auth.status || 403 });
    }

    const { data: rows, error } = await auth.admin
      .from('staff_members')
      .select('id, business_id, branch_id, user_id, role, created_at')
      .eq('business_id', businessId)
      .in('role', ['staff', 'driver'])
      .order('created_at', { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    // Resolve emails for all staff user_ids
    const staffWithEmails = await Promise.all(
      (rows || []).map(async (row) => {
        const { data: userData } = await auth.admin!.auth.admin.getUserById(row.user_id);
        return {
          ...row,
          email: userData?.user?.email || 'Sin correo',
        };
      })
    );

    return NextResponse.json({ staff: staffWithEmails });
  } catch (err: any) {
    console.error('[API /api/staff GET] Error:', err);
    return NextResponse.json(
      { error: err.message || 'Error al cargar el equipo.' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { businessId, email, role, branchId } = body;

    if (!businessId || !isValidUUID(businessId)) {
      return NextResponse.json({ error: 'ID de negocio inválido.' }, { status: 400 });
    }

    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      return NextResponse.json({ error: 'Ingresá un correo electrónico válido.' }, { status: 400 });
    }

    if (role !== 'staff' && role !== 'driver') {
      return NextResponse.json({ error: 'Rol inválido. Debe ser cocina (staff) o repartidor (driver).' }, { status: 400 });
    }

    const auth = await authorizeOwner(businessId);
    if (!auth.authorized || !auth.admin || !auth.business) {
      return NextResponse.json({ error: auth.error }, { status: auth.status || 403 });
    }

    const admin = auth.admin;

    // 1. Find or create user in Supabase Auth (confirmed, OTP-ready, no password required)
    let userId: string | null = null;
    const { data: listData } = await admin.auth.admin.listUsers({ perPage: 1000 });
    const existingUser = listData?.users?.find(
      (u) => u.email?.toLowerCase() === cleanEmail
    );

    if (existingUser) {
      userId = existingUser.id;
      if (!existingUser.email_confirmed_at) {
        await admin.auth.admin.updateUserById(userId, { email_confirm: true });
      }
    } else {
      const { data: created, error: createErr } = await admin.auth.admin.createUser({
        email: cleanEmail,
        email_confirm: true,
        user_metadata: { role, business_id: businessId },
      });

      if (createErr || !created?.user) {
        console.error('[API /api/staff POST] Create user error:', createErr);
        return NextResponse.json(
          { error: createErr?.message || 'No se pudo crear la cuenta del empleado.' },
          { status: 400 }
        );
      }
      userId = created.user.id;
    }

    // Prevent overwriting the owner's own role by mistake
    if (auth.business.owner_id === userId) {
      return NextResponse.json(
        { error: 'Este correo ya es el dueño del negocio y tiene acceso total a todos los paneles.' },
        { status: 400 }
      );
    }

    const validBranchId = branchId && isValidUUID(branchId) ? branchId : null;

    // 2. Upsert into staff_members
    const { data: staffRow, error: upsertErr } = await admin
      .from('staff_members')
      .upsert(
        {
          business_id: businessId,
          user_id: userId,
          role,
          branch_id: validBranchId,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'business_id,user_id' }
      )
      .select('id, business_id, branch_id, user_id, role, created_at')
      .single();

    if (upsertErr || !staffRow) {
      console.error('[API /api/staff POST] Upsert staff error:', upsertErr);
      return NextResponse.json(
        { error: upsertErr?.message || 'Error al guardar el miembro del equipo.' },
        { status: 400 }
      );
    }

    // 3. Look up branch name (if assigned) and send invite email via Resend
    let branchName: string | null = null;
    if (validBranchId) {
      const { data: br } = await admin
        .from('branches')
        .select('name')
        .eq('id', validBranchId)
        .maybeSingle();
      branchName = br?.name || null;
    }

    const emailRes = await sendStaffInviteEmail({
      to: cleanEmail,
      businessName: auth.business.name,
      role,
      branchName,
    });

    return NextResponse.json({
      success: true,
      emailSent: emailRes.success,
      member: {
        ...staffRow,
        email: cleanEmail,
      },
    });
  } catch (err: any) {
    console.error('[API /api/staff POST] Error:', err);
    return NextResponse.json(
      { error: err.message || 'Error interno al agregar miembro.' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const id = request.nextUrl.searchParams.get('id');
    const businessId = request.nextUrl.searchParams.get('businessId');

    if (!id || !isValidUUID(id) || !businessId || !isValidUUID(businessId)) {
      return NextResponse.json({ error: 'Parámetros inválidos.' }, { status: 400 });
    }

    const auth = await authorizeOwner(businessId);
    if (!auth.authorized || !auth.admin) {
      return NextResponse.json({ error: auth.error }, { status: auth.status || 403 });
    }

    const { error } = await auth.admin
      .from('staff_members')
      .delete()
      .eq('id', id)
      .eq('business_id', businessId)
      .neq('role', 'owner');

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error('[API /api/staff DELETE] Error:', err);
    return NextResponse.json(
      { error: err.message || 'Error al eliminar miembro del equipo.' },
      { status: 500 }
    );
  }
}
