import { NextResponse, type NextRequest } from 'next/server';

export async function middleware(request: NextRequest) {
  // const session = request.cookies.get('session')?.value;

  // const { pathname } = request.nextUrl;

  // const isAuthPage = pathname === '/login' || pathname === '/signup';

  // // If the user is authenticated and tries to access an auth page, redirect to admin.
  // if (session && isAuthPage) {
  //   return NextResponse.redirect(new URL('/admin', request.url));
  // }

  // // If the user is not authenticated and tries to access a protected page, redirect to login.
  // if (!session && pathname.startsWith('/admin')) {
  //   return NextResponse.redirect(new URL('/login', request.url));
  // }
  
  // // If the user is not authenticated and tries to access a protected API route, deny access.
  // if (!session && pathname.startsWith('/api')) {
  //   const isAuthApi = pathname.startsWith('/api/auth');
  //   if(!isAuthApi) {
  //       return new NextResponse('Unauthorized', { status: 401 });
  //   }
  // }


  return NextResponse.next();
}

export const config = {
  // The matcher should be the same as the one provided previously.
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
