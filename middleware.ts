import { NextResponse, type NextRequest } from 'next/server';

/**
 * Sin sesión → /login. Mira `py_panel`, un aviso sin token que la API comparte con este subdominio
 * (el token, `py_session`, queda solo en el host de la API). La validez la verifica la API en cada request
 * (y un 401 también manda al login desde api-client).
 */
export function middleware(req: NextRequest) {
  if (req.cookies.has('py_panel')) return NextResponse.next();
  const url = req.nextUrl.clone();
  url.pathname = '/login';
  url.search = '';
  url.searchParams.set('next', req.nextUrl.pathname + req.nextUrl.search);
  return NextResponse.redirect(url);
}

export const config = {
  // brand/ e íconos: el login los muestra antes de que haya sesión.
  // /clave/<token>: el dueño elige su contraseña con el link de WhatsApp, todavía sin sesión.
  matcher: ['/((?!login(?:/|$)|clave/|brand/|icon\\.svg|apple-icon\\.png|_next/static|_next/image|favicon.ico).*)'],
};
