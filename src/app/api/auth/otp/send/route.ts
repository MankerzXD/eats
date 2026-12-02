import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { sendStaffOtpEmail } from '@/lib/email/resend';

export async function POST(request: NextRequest) {
  try {
    const { email, role: requestedRole = 'staff' } = await request.json();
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

    // 1. Look up user by email
    const { data: listData } = await supabaseAdmin.auth.admin.listUsers({ perPage: 1000 });
    const existingUser = listData?.users?.find(
      (u) => u.email?.toLowerCase() === cleanEmail
    );

    if (!existingUser) {
      return NextResponse.json(
        {
          error:
            'Este correo no está registrado en ningún negocio. Pedile al dueño que te agregue en Admin → Pagos y Equipo.',
        },
        { status: 404 }
      );
    }

    // 2. Resolve business membership and authorized role
    let businessName = '';
    let businessSlug = '';
    let authorizedRole: 'owner' | 'staff' | 'driver' | null = null;
    let branchId: string | null = null;

    // Check staff_members first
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

    // Also check if user is directly owner of a business
    if (!businessSlug) {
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
      }
    }

    if (!businessSlug || !authorizedRole) {
      return NextResponse.json(
        {
          error:
            'Tu cuenta no tiene permisos asignados en ningún local activo. Pedile al dueño que te habilite acceso.',
        },
        { status: 403 }
      );
    }

    // Determine target role: owners can open whichever panel they requested;
    // staff/drivers always go to their assigned role panel.
    const targetRole: 'owner' | 'staff' | 'driver' =
      authorizedRole === 'owner'
        ? (requestedRole === 'driver' || requestedRole === 'staff' ? requestedRole : 'owner')
        : authorizedRole;

    // 3. Generate native Supabase Auth OTP via admin.generateLink (no Supabase SMTP needed!)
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

    // 4. Send the OTP code directly via verified Resend domain
    const sendResult = await sendStaffOtpEmail({
      to: cleanEmail,
      code: emailOtp,
      businessName,
      role: targetRole,
    });

    if (!sendResult.success) {
      return NextResponse.json(
        { error: `No se pudo enviar el correo con el código: ${sendResult.error || 'Error de Resend'}` },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      businessName,
      slug: businessSlug,
      role: targetRole,
      branchId,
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
