import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { sendStaffOtpEmail } from '@/lib/email/resend';
import { isSuperAdminEmail } from '@/lib/auth/superadminEmails';

export async function POST(request: NextRequest) {
  try {
    const { email, role: requestedRole = 'owner' } = await request.json();
    const cleanEmail = String(email || '').trim().toLowerCase();

    if (!cleanEmail || !cleanEmail.includes('@')) {
      return NextResponse.json(
        { error: 'Por favor ingresá un correo electrónico válido.' },
        { status: 400 }
      );
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !serviceKey) {
      return NextResponse.json(
        { error: 'Configuración del servidor incompleta.' },
        { status: 500 }
      );
    }

    const supabaseAdmin = createClient(supabaseUrl, serviceKey);
    const isSuperAdmin = isSuperAdminEmail(cleanEmail);

    // 1. Look up user by email
    const { data: listData } = await supabaseAdmin.auth.admin.listUsers({ perPage: 1000 });
    let existingUser = listData?.users?.find(
      (u) => u.email?.toLowerCase() === cleanEmail
    );

    // Auto-provision authorized SaaS owner email on first login if not yet in auth.users
    if (!existingUser && isSuperAdmin) {
      const { data: createdSuper, error: createErr } =
        await supabaseAdmin.auth.admin.createUser({
          email: cleanEmail,
          email_confirm: true,
          user_metadata: { is_superadmin: true },
        });
      if (createErr || !createdSuper?.user) {
        return NextResponse.json(
          { error: createErr?.message || 'No se pudo inicializar el usuario.' },
          { status: 400 }
        );
      }
      existingUser = createdSuper.user;
    }

    if (!existingUser) {
      return NextResponse.json(
        {
          error:
            'Este correo no está registrado en ningún negocio. Si sos dueño creá tu local en "Registrar nuevo negocio"; si sos staff o cadete pedile al dueño que te agregue en Pagos y Equipo.',
        },
        { status: 404 }
      );
    }

    // 2. Resolve business ownership / staff membership
    let businessName = '';
    let businessSlug = '';
    let authorizedRole: 'owner' | 'staff' | 'driver' | null = null;
    let branchId: string | null = null;
    let hasOwnedBusiness = false;

    // Check if owner of a business first
    const { data: ownedBiz } = await supabaseAdmin
      .from('businesses')
      .select('id, name, slug')
      .eq('owner_id', existingUser.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (ownedBiz?.slug) {
      businessName = ownedBiz.name;
      businessSlug = ownedBiz.slug;
      authorizedRole = 'owner';
      hasOwnedBusiness = true;
    }

    // Otherwise check staff_members
    if (!businessSlug) {
      const { data: staffRecord } = await supabaseAdmin
        .from('staff_members')
        .select('business_id, branch_id, role, businesses(id, name, slug)')
        .eq('user_id', existingUser.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (staffRecord && (staffRecord as any).businesses?.slug) {
        const biz = (staffRecord as any).businesses;
        businessName = biz.name;
        businessSlug = biz.slug;
        authorizedRole = staffRecord.role as 'owner' | 'staff' | 'driver';
        branchId = staffRecord.branch_id || null;
      }
    }

    // Super Admin without a tenant restaurant goes directly to /superadmin
    let redirectTo: string | null = null;
    if (isSuperAdmin && !hasOwnedBusiness) {
      businessName = 'Mankerz Eats';
      businessSlug = '';
      authorizedRole = 'owner';
      redirectTo = '/superadmin';
    }

    if (!authorizedRole) {
      return NextResponse.json(
        {
          error:
            'Tu cuenta no tiene permisos asignados en ningún local activo. Pedile al dueño que te habilite acceso.',
        },
        { status: 403 }
      );
    }

    // Owners can open whichever panel they picked; staff/drivers always go to their assigned role
    const targetRole: 'owner' | 'staff' | 'driver' =
      authorizedRole === 'owner'
        ? requestedRole === 'driver' || requestedRole === 'staff'
          ? requestedRole
          : 'owner'
        : authorizedRole;

    // 3. Generate native Supabase Auth OTP via admin.generateLink (bypasses Supabase SMTP)
    const { data: linkData, error: linkErr } = await supabaseAdmin.auth.admin.generateLink({
      type: 'magiclink',
      email: cleanEmail,
    });

    const emailOtp = linkData?.properties?.email_otp;

    if (linkErr || !emailOtp) {
      console.error('[API /api/auth/otp/send] generateLink error:', linkErr);
      return NextResponse.json(
        { error: 'No se pudo generar el código OTP. Intentá nuevamente en unos segundos.' },
        { status: 500 }
      );
    }

    // 4. Send the OTP code via verified Resend domain
    const sendResult = await sendStaffOtpEmail({
      to: cleanEmail,
      code: emailOtp,
      businessName,
      role: targetRole,
    });

    if (!sendResult.success) {
      return NextResponse.json(
        {
          error: `No se pudo enviar el correo con el código: ${
            sendResult.error || 'Error de Resend'
          }`,
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      businessName,
      slug: businessSlug,
      role: targetRole,
      branchId,
      redirectTo,
      otpLength: emailOtp.length,
    });
  } catch (err: any) {
    console.error('[API /api/auth/otp/send] Unexpected error:', err);
    return NextResponse.json(
      { error: err.message || 'Error interno al enviar el código OTP.' },
      { status: 500 }
    );
  }
}
