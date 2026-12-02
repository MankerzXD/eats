import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin, isSuperAdminEmail } from '@/lib/auth/superadmin';
import { sendStaffOtpEmail } from '@/lib/email/resend';

export async function POST(request: NextRequest) {
  try {
    const { email } = await request.json();
    const cleanEmail = String(email || '').trim().toLowerCase();

    if (!cleanEmail || !isSuperAdminEmail(cleanEmail)) {
      return NextResponse.json(
        { error: 'Este correo no está autorizado como Dueño del SaaS.' },
        { status: 403 }
      );
    }

    const admin = getSupabaseAdmin();

    // Ensure the superadmin user exists in Supabase Auth
    const { data: listData } = await admin.auth.admin.listUsers({ perPage: 1000 });
    const existing = listData?.users?.find(
      (u) => u.email?.toLowerCase() === cleanEmail
    );

    if (!existing) {
      const { error: createErr } = await admin.auth.admin.createUser({
        email: cleanEmail,
        email_confirm: true,
        user_metadata: { is_superadmin: true },
      });
      if (createErr) {
        return NextResponse.json({ error: createErr.message }, { status: 400 });
      }
    }

    const { data: linkData, error: linkErr } = await admin.auth.admin.generateLink({
      type: 'magiclink',
      email: cleanEmail,
    });

    const emailOtp = linkData?.properties?.email_otp;
    if (linkErr || !emailOtp) {
      return NextResponse.json(
        { error: 'No se pudo generar el código OTP.' },
        { status: 500 }
      );
    }

    const sendRes = await sendStaffOtpEmail({
      to: cleanEmail,
      code: emailOtp,
      businessName: 'Mankerz Eats — Panel Super Admin',
      role: 'owner',
    });

    if (!sendRes.success) {
      return NextResponse.json(
        { error: `No se pudo enviar el correo OTP: ${sendRes.error || 'Error de Resend'}` },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      otpLength: emailOtp.length,
    });
  } catch (err: any) {
    console.error('[API /api/superadmin/otp] Error:', err);
    return NextResponse.json(
      { error: err.message || 'Error al enviar código OTP.' },
      { status: 500 }
    );
  }
}
