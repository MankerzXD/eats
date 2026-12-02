import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { isSuperAdminEmail } from '@/lib/auth/superadminEmails';

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Ignore static assets, api routes, and Next internals
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api') ||
    pathname.startsWith('/favicon.ico') ||
    pathname.match(/\.(svg|png|jpg|jpeg|gif|webp)$/)
  ) {
    return NextResponse.next();
  }

  // Create Supabase response client to manage cookies
  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  // If Supabase is not properly configured yet (placeholder), allow access gracefully
  if (!supabaseUrl || !supabaseKey || supabaseUrl.includes('placeholder')) {
    return response;
  }

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: Array<{ name: string; value: string; options?: any }>) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        );
      },
    },
  });

  // Fetch current auth user
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Protect /superadmin strictly through main /login (no separate login page)
  if (pathname === '/superadmin' || pathname.startsWith('/superadmin/')) {
    if (!user) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('next', pathname);
      return NextResponse.redirect(loginUrl);
    }
    if (!isSuperAdminEmail(user.email)) {
      return NextResponse.redirect(new URL('/login?error=unauthorized', request.url));
    }
    return response;
  }

  // Root or auth pages
  if (pathname === '/' || pathname === '/login' || pathname === '/signup') {
    // If user is logged in and visits /login or /signup, redirect to their dashboard
    if (user && (pathname === '/login' || pathname === '/signup')) {
      // 1. Check if owner of a business
      const { data: ownedBiz } = await supabase
        .from('businesses')
        .select('slug')
        .eq('owner_id', user.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (ownedBiz?.slug) {
        return NextResponse.redirect(new URL(`/${ownedBiz.slug}/admin`, request.url));
      }

      // 2. Check if SaaS Super Admin (no tenant store -> go straight to /superadmin)
      if (isSuperAdminEmail(user.email)) {
        return NextResponse.redirect(new URL('/superadmin', request.url));
      }

      // 3. Check staff members
      const { data: staffRecord } = await supabase
        .from('staff_members')
        .select('business_id, role, businesses(slug)')
        .eq('user_id', user.id)
        .limit(1)
        .maybeSingle();

      if (staffRecord && (staffRecord as any).businesses?.slug) {
        const slug = (staffRecord as any).businesses.slug;
        const role = staffRecord.role;
        if (role === 'owner') {
          return NextResponse.redirect(new URL(`/${slug}/admin`, request.url));
        } else if (role === 'staff') {
          return NextResponse.redirect(new URL(`/${slug}/staff`, request.url));
        } else if (role === 'driver') {
          return NextResponse.redirect(new URL(`/${slug}/delivery`, request.url));
        }
      }
    }
    return response;
  }

  // Extract [negocio] from path: e.g. /mankerz-burger/admin -> parts[1] is 'mankerz-burger'
  const pathParts = pathname.split('/').filter(Boolean);
  if (pathParts.length === 0) return response;

  const negocioSlug = pathParts[0];

  // Reserved non-business paths
  const reservedPaths = ['login', 'signup', 'auth', 'api', 'admin', 'superadmin'];
  if (reservedPaths.includes(negocioSlug)) {
    return response;
  }

  // If the user is navigating to the suspended page itself, avoid redirect loop
  if (pathParts[1] === 'suspended') {
    return response;
  }

  // 1. Verify business status in Supabase
  try {
    const { data: business } = await supabase
      .from('businesses')
      .select('id, status, grace_period_ends_at')
      .eq('slug', negocioSlug)
      .single();

    if (business) {
      // Check suspension rule: status === 'suspended' and now() > grace_period_ends_at
      if (business.status === 'suspended') {
        const graceEnd = business.grace_period_ends_at
          ? new Date(business.grace_period_ends_at).getTime()
          : 0;
        const now = Date.now();

        if (now > graceEnd) {
          // Block access and redirect to suspended notice
          return NextResponse.redirect(new URL(`/${negocioSlug}/suspended`, request.url));
        }
      }

      // Check paused status: temporarily pause storefront and operational panels
      if (business.status === 'paused') {
        return NextResponse.redirect(
          new URL(`/${negocioSlug}/suspended?status=paused`, request.url)
        );
      }

      // 2. Protect /admin, /staff, and /delivery
      const section = pathParts[1];
      if (section === 'admin' || section === 'staff' || section === 'delivery') {
        if (!user) {
          const loginUrl = new URL('/login', request.url);
          loginUrl.searchParams.set('next', pathname);
          return NextResponse.redirect(loginUrl);
        }

        // Check if user is owner of this business directly
        const { data: isOwner } = await supabase
          .from('businesses')
          .select('id')
          .eq('id', business.id)
          .eq('owner_id', user.id)
          .maybeSingle();

        // Check staff membership and role
        const { data: staffMember } = await supabase
          .from('staff_members')
          .select('role')
          .eq('business_id', business.id)
          .eq('user_id', user.id)
          .maybeSingle();

        let role = isOwner ? 'owner' : staffMember?.role;

        // Demo accounts bypass for official demo stores
        if (!role && user.email) {
          if (user.email === 'owner@mankerz.xyz' || (negocioSlug === 'mankerz-burger' && user.email.includes('owner'))) {
            role = 'owner';
          } else if (user.email === 'cocina@mankerz.xyz' || (negocioSlug === 'mankerz-burger' && user.email.includes('cocina'))) {
            role = 'staff';
          } else if (user.email === 'cadete@mankerz.xyz' || (negocioSlug === 'mankerz-burger' && user.email.includes('cadete'))) {
            role = 'driver';
          }
        }

        if (!role) {
          // User is not part of this business
          return NextResponse.redirect(new URL('/login?error=unauthorized', request.url));
        }

        // Role-based access control:
        // owner: full access (/admin, /staff, /delivery)
        // staff: /staff only
        // driver: /delivery only
        if (section === 'admin' && role !== 'owner') {
          return NextResponse.redirect(new URL(`/${negocioSlug}/staff`, request.url));
        }

        if (section === 'staff' && role !== 'owner' && role !== 'staff') {
          return NextResponse.redirect(new URL(`/${negocioSlug}/delivery`, request.url));
        }

        if (section === 'delivery' && role !== 'owner' && role !== 'driver') {
          return NextResponse.redirect(new URL(`/${negocioSlug}/staff`, request.url));
        }
      }
    }
  } catch (err) {
    console.error('Middleware check error:', err);
  }

  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
};
