import { NextRequest, NextResponse } from 'next/server';
import { requireSuperAdmin } from '@/lib/auth/superadmin';
import { sendBusinessStatusEmail } from '@/lib/email/resend';
import { isValidUUID } from '@/lib/utils/format';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireSuperAdmin();
    if (!auth.authorized) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { id } = await context.params;
    if (!id || !isValidUUID(id)) {
      return NextResponse.json({ error: 'ID de negocio inválido.' }, { status: 400 });
    }

    const body = await request.json();
    const { status, payment_status, extendDays, reason, notifyOwner } = body;

    const admin = auth.admin;

    const { data: existingBiz, error: fetchErr } = await admin
      .from('businesses')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (fetchErr || !existingBiz) {
      return NextResponse.json({ error: 'Negocio no encontrado.' }, { status: 404 });
    }

    const updates: Record<string, any> = {
      updated_at: new Date().toISOString(),
    };

    const validStatuses = ['active', 'trial', 'paused', 'suspended'];
    if (status && validStatuses.includes(status)) {
      updates.status = status;

      // Enforce immediate suspension by expiring grace_period_ends_at
      if (status === 'suspended') {
        updates.grace_period_ends_at = new Date(Date.now() - 60_000).toISOString();
      } else if (status === 'active') {
        // Ensure valid subscription/grace period if it was expired
        const currentSubEnd = existingBiz.subscription_ends_at
          ? new Date(existingBiz.subscription_ends_at).getTime()
          : 0;
        if (currentSubEnd < Date.now()) {
          const newSubEnd = new Date(Date.now() + 30 * 86400_000);
          updates.subscription_ends_at = newSubEnd.toISOString();
          updates.grace_period_ends_at = new Date(
            newSubEnd.getTime() + 5 * 86400_000
          ).toISOString();
        } else {
          updates.grace_period_ends_at = new Date(
            currentSubEnd + 5 * 86400_000
          ).toISOString();
        }
      }
    }

    const validPaymentStatuses = ['paid', 'unpaid', 'past_due'];
    if (payment_status && validPaymentStatuses.includes(payment_status)) {
      updates.payment_status = payment_status;
    }

    if (typeof extendDays === 'number' && extendDays > 0) {
      const baseTs = existingBiz.subscription_ends_at
        ? Math.max(Date.now(), new Date(existingBiz.subscription_ends_at).getTime())
        : Date.now();
      const newEnd = new Date(baseTs + extendDays * 86400_000);
      updates.subscription_ends_at = newEnd.toISOString();
      updates.grace_period_ends_at = new Date(newEnd.getTime() + 5 * 86400_000).toISOString();
      if (!updates.payment_status) {
        updates.payment_status = 'paid';
      }
      if (!updates.status && existingBiz.status !== 'active') {
        updates.status = 'active';
      }
    }

    const { data: updatedBiz, error: updateErr } = await admin
      .from('businesses')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (updateErr) {
      return NextResponse.json({ error: updateErr.message }, { status: 400 });
    }

    // Optional email notification to the business owner via Resend
    let emailSent = false;
    if (
      notifyOwner &&
      existingBiz.owner_id &&
      (updates.status === 'suspended' || updates.status === 'paused' || updates.status === 'active')
    ) {
      const { data: ownerUser } = await admin.auth.admin.getUserById(existingBiz.owner_id);
      const ownerEmail = ownerUser?.user?.email;
      if (ownerEmail) {
        const res = await sendBusinessStatusEmail({
          to: ownerEmail,
          businessName: existingBiz.name,
          slug: existingBiz.slug,
          status: updates.status,
          reason: typeof reason === 'string' && reason.trim() ? reason.trim() : undefined,
        });
        emailSent = res.success;
      }
    }

    return NextResponse.json({
      success: true,
      emailSent,
      business: updatedBiz,
    });
  } catch (err: any) {
    console.error('[API /api/superadmin/businesses/[id] PATCH] Error:', err);
    return NextResponse.json(
      { error: err.message || 'Error al actualizar el negocio.' },
      { status: 500 }
    );
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireSuperAdmin();
    if (!auth.authorized) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { id } = await context.params;
    if (!id || !isValidUUID(id)) {
      return NextResponse.json({ error: 'ID de negocio inválido.' }, { status: 400 });
    }

    const admin = auth.admin;

    // 1. Fetch branch IDs to delete child tables cleanly (orders has ON DELETE RESTRICT on branch_id)
    const { data: bizBranches } = await admin
      .from('branches')
      .select('id')
      .eq('business_id', id);

    const branchIds = (bizBranches || []).map((b) => b.id);

    // 2. Delete orders first (prevents FK restriction on branches)
    await admin.from('orders').delete().eq('business_id', id);

    // 3. Delete delivery_routes and branch_products tied to branches
    if (branchIds.length > 0) {
      await admin.from('delivery_routes').delete().in('branch_id', branchIds);
      await admin.from('branch_products').delete().in('branch_id', branchIds);
    }

    // 4. Delete products, categories, staff_members, branches
    await admin.from('products').delete().eq('business_id', id);
    await admin.from('categories').delete().eq('business_id', id);
    await admin.from('staff_members').delete().eq('business_id', id);
    await admin.from('branches').delete().eq('business_id', id);

    // 5. Finally delete the business itself
    const { error: deleteErr } = await admin.from('businesses').delete().eq('id', id);

    if (deleteErr) {
      console.error('[API /api/superadmin/businesses/[id] DELETE] Error:', deleteErr);
      return NextResponse.json({ error: deleteErr.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, deletedId: id });
  } catch (err: any) {
    console.error('[API /api/superadmin/businesses/[id] DELETE] Unexpected error:', err);
    return NextResponse.json(
      { error: err.message || 'Error al eliminar el negocio.' },
      { status: 500 }
    );
  }
}
