
import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET || 'default-secret-please-change');

export async function middleware(req: NextRequest) {
  const sessionCookie = req.cookies.get('session');
  const { pathname } = req.nextUrl;

  const isApiRoute = pathname.startsWith('/api');
  const isLoginPage = pathname.startsWith('/login');

  // Allow access to login page and API auth routes
  if (isLoginPage || pathname.startsWith('/api/auth')) {
    return NextResponse.next();
  }
  
  // For other API routes, require a valid session but don't redirect
  if(isApiRoute) {
    if (!sessionCookie) {
      return new NextResponse(JSON.stringify({ error: 'Unauthorized' }), { status: 401 });
    }
     try {
        await jwtVerify(sessionCookie.value, JWT_SECRET);
        return NextResponse.next();
      } catch (err) {
        return new NextResponse(JSON.stringify({ error: 'Unauthorized' }), { status: 401 });
      }
  }


  // For UI routes, redirect to login if no session cookie
  if (!sessionCookie) {
    const url = req.nextUrl.clone();
    url.pathname = '/login';
    return NextResponse.redirect(url);
  }

  // Verify the JWT for UI routes
  try {
    const { payload } = await jwtVerify(sessionCookie.value, JWT_SECRET);
    const userRole = payload.role as string;

    // Admin-only route
    if (pathname.startsWith('/admin/manage-users') && userRole !== 'admin') {
      // Redirect non-admins away from the user management page
      const url = req.nextUrl.clone();
      url.pathname = '/admin'; // or a dedicated 'unauthorized' page
      return NextResponse.redirect(url);
    }
    
    // Token is valid and has permission, allow the request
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
  matcher: ['/admin/:path*', '/api/:path*'],
};
