import { NextResponse, type NextRequest } from 'next/server';

/**
 * Sin cookie de sesión → /login. Solo chequea que exista: la validez la verifica la API en cada request
 * (y un 401 también manda al login desde api-client).
 */
export function middleware(req: NextRequest) {
  if (req.cookies.has('cy_session')) return NextResponse.next();
  const url = req.nextUrl.clone();
  url.pathname = '/login';
  url.search = '';
  url.searchParams.set('next', req.nextUrl.pathname + req.nextUrl.search);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ['/((?!login(?:/|$)|_next/static|_next/image|favicon.ico).*)'],
};
