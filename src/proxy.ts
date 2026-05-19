import { NextResponse, type NextRequest } from 'next/server';
import { auth } from '@/lib/auth/server';

const PROTECTED = [/^\/admin(\/|$)/, /^\/now(\/|$)/];

export default async function proxy(req: NextRequest) {
  const { data: session } = await auth.getSession();
  const path = req.nextUrl.pathname;
  const isProtected = PROTECTED.some((re) => re.test(path));
  if (isProtected && !session) {
    const url = req.nextUrl.clone();
    url.pathname = '/login';
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.\\w+$).*)'],
};
