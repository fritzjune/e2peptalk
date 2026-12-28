import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { BLOCK_COOKIE, GATE_COOKIE, verifyToken } from './lib/gate';

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Payment providers call webhooks without cookies; signatures protect that route.
  const open = pathname.startsWith('/api/webhooks/');
  // Admins sign in with their own authentication, not the visitor gate.
  const admin = pathname === '/admin' || pathname.startsWith('/admin/');

  if (!open && !admin) {
    const passed = await verifyToken(request.cookies.get(GATE_COOKIE)?.value);
    const blocked = request.cookies.has(BLOCK_COOKIE);
    const onGate = pathname === '/entry' || pathname === '/entry/restricted';

    if (!passed || blocked) {
      if (pathname.startsWith('/api/'))
        return NextResponse.json({ error: 'Entry verification required' }, { status: 403 });
      const target = blocked ? '/entry/restricted' : '/entry';
      if (pathname !== target) {
        const url = new URL(target, request.url);
        if (!blocked && !onGate) url.searchParams.set('next', pathname + request.nextUrl.search);
        return NextResponse.redirect(url);
      }
    }
  }

  // Keep a Supabase session fresh for account and admin pages.
  let response = NextResponse.next({ request });
  if ((admin || pathname.startsWith('/account') || pathname === '/checkout') && process.env.NEXT_PUBLIC_SUPABASE_URL) {
    const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list) => {
          list.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    });
    await supabase.auth.getUser();
  }
  return response;
}

export const config = {
  // Everything except build assets and crawler files.
  matcher: ['/((?!_next/static|_next/image|favicon.ico|icon.svg|robots.txt|sitemap.xml|opengraph-image).*)'],
};
