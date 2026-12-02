import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { sendWelcomeEmail, sendStaffOtpEmail } from '@/lib/email/resend';

export async function POST(request: NextRequest) {
  try {
    const { businessName, slug, email } = await request.json();
    const cleanEmail = String(email || '').trim().toLowerCase();

    if (!cleanEmail || !businessName) {
      return NextResponse.json(
        { error: 'Por favor completá el nombre del negocio y tu correo electrónico.' },
        { status: 400 }
      );
    }

    const cleanSlug = (slug || businessName)
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

    if (!cleanSlug) {
      return NextResponse.json(
        { error: 'Por favor ingresá un slug válido para tu tienda.' },
        { status: 400 }
      );
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !serviceKey) {
      return NextResponse.json(
        { error: 'Error de configuración del servidor (variables de entorno).' },
        { status: 500 }
      );
    }

    const supabaseAdmin = createClient(supabaseUrl, serviceKey);

    // 1. Create or retrieve auth user (passwordless, OTP-ready)
    let userId: string | null = null;
    const { data: listData } = await supabaseAdmin.auth.admin.listUsers({ perPage: 1000 });
    const existingUser = listData?.users?.find(
      (u) => u.email?.toLowerCase() === cleanEmail
    );

    if (existingUser) {
      userId = existingUser.id;
      if (!existingUser.email_confirmed_at) {
        await supabaseAdmin.auth.admin.updateUserById(userId, { email_confirm: true });
      }
    } else {
      const { data: userData, error: createError } = await supabaseAdmin.auth.admin.createUser({
        email: cleanEmail,
        email_confirm: true,
        user_metadata: { role: 'owner', business_name: businessName },
      });

      if (createError || !userData?.user) {
        console.error('Error creating user via admin:', createError);
        return NextResponse.json(
          { error: createError?.message || 'No se pudo crear la cuenta.' },
          { status: 400 }
        );
      }
      userId = userData.user.id;
    }

    // 2. Check if business slug already exists
    const { data: existingBiz } = await supabaseAdmin
      .from('businesses')
      .select('id, slug, owner_id')
      .eq('slug', cleanSlug)
      .maybeSingle();

    if (existingBiz && existingBiz.owner_id && existingBiz.owner_id !== userId) {
      return NextResponse.json(
        { error: `La dirección "${cleanSlug}" ya está en uso por otro negocio. Elegí otro slug.` },
        { status: 409 }
      );
    }

    let businessRecord: any = null;

    if (existingBiz) {
      const { data: updatedBiz } = await supabaseAdmin
        .from('businesses')
        .update({
          name: businessName,
          owner_id: userId,
          status: 'active',
          payment_status: 'paid',
          updated_at: new Date().toISOString(),
        })
        .eq('id', existingBiz.id)
        .select()
        .single();
      businessRecord = updatedBiz || existingBiz;
    } else {
      const { data: insertedBiz, error: insertErr } = await supabaseAdmin
        .from('businesses')
        .insert({
          name: businessName,
          slug: cleanSlug,
          owner_id: userId,
          status: 'trial',
          payment_status: 'paid',
        })
        .select()
        .single();

      if (insertErr) {
        console.error('Error inserting business:', insertErr);
        return NextResponse.json({ error: insertErr.message }, { status: 400 });
      }

      businessRecord = insertedBiz;
    }

    // 3. Ensure staff_members record exists for this user as owner
    if (userId && businessRecord?.id) {
      await supabaseAdmin.from('staff_members').upsert(
        {
          business_id: businessRecord.id,
          user_id: userId,
          role: 'owner',
        },
        { onConflict: 'business_id,user_id' }
      );
    }

    // 4. Generate OTP for instant verification & send OTP + Welcome emails via Resend
    const { data: linkData, error: linkErr } = await supabaseAdmin.auth.admin.generateLink({
      type: 'magiclink',
      email: cleanEmail,
    });

    const emailOtp = linkData?.properties?.email_otp;
    if (linkErr || !emailOtp) {
      return NextResponse.json(
        { error: 'Negocio creado, pero no se pudo generar el código OTP. Ingresá desde /login.' },
        { status: 500 }
      );
    }

    const otpRes = await sendStaffOtpEmail({
      to: cleanEmail,
      code: emailOtp,
      businessName,
      role: 'owner',
    });

    if (!otpRes.success) {
      return NextResponse.json(
        { error: `No se pudo enviar el código OTP: ${otpRes.error || 'Error de Resend'}` },
        { status: 500 }
      );
    }

    // Welcome email in background
    sendWelcomeEmail({
      to: cleanEmail,
      businessName,
      slug: cleanSlug,
    }).catch((emailErr) => {
      console.warn('Welcome email notice:', emailErr);
    });

    return NextResponse.json({
      success: true,
      slug: cleanSlug,
      business: businessRecord,
      userId,
      otpLength: emailOtp.length,
    });
  } catch (err: any) {
    console.error('Unexpected error in register-business route:', err);
    return NextResponse.json(
      { error: err.message || 'Error interno del servidor' },
      { status: 500 }
    );
  }
}
