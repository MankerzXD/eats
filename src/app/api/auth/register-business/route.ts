import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { sendWelcomeEmail } from '@/lib/email/resend';

export async function POST(request: NextRequest) {
  try {
    const { businessName, slug, email, password } = await request.json();

    if (!email || !password || !businessName) {
      return NextResponse.json(
        { error: 'Por favor completá todos los campos requeridos.' },
        { status: 400 }
      );
    }

    const cleanSlug = (slug || businessName)
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !serviceKey) {
      return NextResponse.json(
        { error: 'Error de configuración del servidor (variables de entorno).' },
        { status: 500 }
      );
    }

    const supabaseAdmin = createClient(supabaseUrl, serviceKey);

    // 1. Create or retrieve auth user with email_confirm: true (no email barrier)
    let userId: string | null = null;

    const { data: userData, error: createError } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { role: 'owner', business_name: businessName },
    });

    if (userData?.user) {
      userId = userData.user.id;
    } else if (
      createError &&
      (createError.message.includes('already registered') ||
        createError.message.includes('already exists'))
    ) {
      // User already exists in auth: look them up and update password
      const { data: listData } = await supabaseAdmin.auth.admin.listUsers();
      const existingUser = listData?.users?.find(
        (u) => u.email?.toLowerCase() === email.toLowerCase()
      );
      if (existingUser) {
        userId = existingUser.id;
        await supabaseAdmin.auth.admin.updateUserById(userId, {
          password,
          email_confirm: true,
        });
      }
    } else if (createError) {
      console.error('Error creating user via admin:', createError);
      return NextResponse.json({ error: createError.message }, { status: 400 });
    }

    // 2. Check if business slug already exists
    const { data: existingBiz } = await supabaseAdmin
      .from('businesses')
      .select('id, slug')
      .eq('slug', cleanSlug)
      .maybeSingle();

    let businessRecord: any = null;

    if (existingBiz) {
      // Update existing business owner
      const { data: updatedBiz, error: updateErr } = await supabaseAdmin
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

      if (updateErr) {
        console.error('Error updating business:', updateErr);
      }
      businessRecord = updatedBiz || existingBiz;
    } else {
      // Insert new business
      const { data: insertedBiz, error: insertErr } = await supabaseAdmin
        .from('businesses')
        .insert({
          name: businessName,
          slug: cleanSlug,
          owner_id: userId,
          status: 'active',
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

    // 4. Send Welcome email via Resend asynchronously
    sendWelcomeEmail({
      to: email,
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
    });
  } catch (err: any) {
    console.error('Unexpected error in register-business route:', err);
    return NextResponse.json(
      { error: err.message || 'Error interno del servidor' },
      { status: 500 }
    );
  }
}
