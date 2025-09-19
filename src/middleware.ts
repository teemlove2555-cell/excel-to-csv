
import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET || 'default-secret-please-change');

export async function middleware(req: NextRequest) {
  const sessionCookie = req.cookies.get('session');
  const { pathname } = req.nextUrl;

  // Allow access to login page and API routes
  if (pathname.startsWith('/login') || pathname.startsWith('/api')) {
    return NextResponse.next();
  }

  // Redirect to login if no session cookie
  if (!sessionCookie) {
    const url = req.nextUrl.clone();
    url.pathname = '/login';
    return NextResponse.redirect(url);
  }

  // Verify the JWT
  try {
    await jwtVerify(sessionCookie.value, JWT_SECRET);
    // Token is valid, allow the request
    return NextResponse.next();
  } catch (err) {
    // Token is invalid, redirect to login
    const url = req.nextUrl.clone();
    url.pathname = '/login';
    // Clear the invalid cookie
    const response = NextResponse.redirect(url);
    response.cookies.set('session', '', { expires: new Date(0), path: '/' });
    return response;
  }
}

export const config = {
  // Match all routes except for static files, and image optimization files
  matcher: ['/admin/:path*'],
};
