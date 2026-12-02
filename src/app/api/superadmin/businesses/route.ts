import { NextResponse } from 'next/server';
import { requireSuperAdmin } from '@/lib/auth/superadmin';

export async function GET() {
  try {
    const auth = await requireSuperAdmin();
    if (!auth.authorized) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const admin = auth.admin;

    // Fetch all required datasets in parallel
    const [
      { data: businesses, error: bizErr },
      { data: branches },
      { data: products },
      { data: staffMembers },
      { data: orders },
      { data: usersData },
    ] = await Promise.all([
      admin.from('businesses').select('*').order('created_at', { ascending: false }),
      admin.from('branches').select('id, business_id, is_active'),
      admin.from('products').select('id, business_id'),
      admin.from('staff_members').select('id, business_id, role'),
      admin
        .from('orders')
        .select('id, business_id, total_amount, status, created_at')
        .neq('status', 'cancelled'),
      admin.auth.admin.listUsers({ perPage: 1000 }),
    ]);

    if (bizErr) {
      return NextResponse.json({ error: bizErr.message }, { status: 400 });
    }

    // Build user_id -> email map
    const userEmailMap = new Map<string, string>();
    (usersData?.users || []).forEach((u) => {
      if (u.id && u.email) userEmailMap.set(u.id, u.email);
    });

    const now = Date.now();
    const ms7d = 7 * 24 * 60 * 60 * 1000;
    const ms30d = 30 * 24 * 60 * 60 * 1000;

    let platformTotalGmv = 0;
    let platformGmv30d = 0;
    let platformTotalOrders = 0;
    let platformOrders30d = 0;
    let activeCount = 0;
    let trialCount = 0;
    let pausedCount = 0;
    let suspendedCount = 0;
    let pastDueCount = 0;

    const enriched = (businesses || []).map((biz) => {
      const bizBranches = (branches || []).filter((b) => b.business_id === biz.id);
      const bizProducts = (products || []).filter((p) => p.business_id === biz.id);
      const bizStaff = (staffMembers || []).filter(
        (s) => s.business_id === biz.id && s.role !== 'owner'
      );
      const bizOrders = (orders || []).filter((o) => o.business_id === biz.id);

      let totalRevenue = 0;
      let revenue30d = 0;
      let orders30d = 0;
      let orders7d = 0;
      let lastOrderAt: string | null = null;
      let lastOrderTs = 0;

      for (const ord of bizOrders) {
        const amt = Number(ord.total_amount) || 0;
        const ts = ord.created_at ? new Date(ord.created_at).getTime() : 0;
        totalRevenue += amt;
        if (ts > lastOrderTs) {
          lastOrderTs = ts;
          lastOrderAt = ord.created_at;
        }
        if (now - ts <= ms30d) {
          revenue30d += amt;
          orders30d += 1;
        }
        if (now - ts <= ms7d) {
          orders7d += 1;
        }
      }

      const avgTicket = bizOrders.length > 0 ? Math.round(totalRevenue / bizOrders.length) : 0;

      platformTotalGmv += totalRevenue;
      platformGmv30d += revenue30d;
      platformTotalOrders += bizOrders.length;
      platformOrders30d += orders30d;

      if (biz.status === 'active') activeCount += 1;
      else if (biz.status === 'trial') trialCount += 1;
      else if (biz.status === 'paused') pausedCount += 1;
      else if (biz.status === 'suspended') suspendedCount += 1;

      if (biz.payment_status === 'unpaid' || biz.payment_status === 'past_due') {
        pastDueCount += 1;
      }

      return {
        ...biz,
        owner_email: biz.owner_id ? userEmailMap.get(biz.owner_id) || null : null,
        metrics: {
          branches_count: bizBranches.length,
          products_count: bizProducts.length,
          staff_count: bizStaff.length,
          total_orders: bizOrders.length,
          orders_30d: orders30d,
          orders_7d: orders7d,
          total_revenue: totalRevenue,
          revenue_30d: revenue30d,
          avg_ticket: avgTicket,
          last_order_at: lastOrderAt,
        },
      };
    });

    return NextResponse.json({
      adminEmail: auth.user.email,
      summary: {
        totalBusinesses: enriched.length,
        activeCount,
        trialCount,
        pausedCount,
        suspendedCount,
        pastDueCount,
        totalGmv: platformTotalGmv,
        gmv30d: platformGmv30d,
        totalOrders: platformTotalOrders,
        orders30d: platformOrders30d,
      },
      businesses: enriched,
    });
  } catch (err: any) {
    console.error('[API /api/superadmin/businesses GET] Error:', err);
    return NextResponse.json(
      { error: err.message || 'Error al obtener métricas de negocios.' },
      { status: 500 }
    );
  }
}
