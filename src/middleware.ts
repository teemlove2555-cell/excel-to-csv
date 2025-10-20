import { NextResponse, type NextRequest } from 'next/server';
import { getAuth } from 'firebase-admin/auth';
import { initializeApp, getApps } from 'firebase-admin/app';

// This is a server-side file, so we can use firebase-admin.
// Note that this is a different firebase instance than the one on the client.
if (getApps().length === 0) {
  initializeApp();
}

async function getAuthenticatedUser(request: NextRequest): Promise<any | null> {
  const session = request.cookies.get('session')?.value;

  if (!session) {
    return null;
  }

  try {
    const decodedIdToken = await getAuth().verifySessionCookie(session, true);
    return decodedIdToken;
  } catch (error) {
    console.error('Error verifying session cookie:', error);
    return null;
  }
}

export async function middleware(request: NextRequest) {
  const user = await getAuthenticatedUser(request);

  const { pathname } = request.nextUrl;

  const isAuthPage = pathname === '/login' || pathname === '/signup';

  if (user && isAuthPage) {
    return NextResponse.redirect(new URL('/admin', request.url));
  }

  if (!user && pathname.startsWith('/admin')) {
    return NextResponse.redirect(new URL('/login', request.url));
  }
  
  if (!user && pathname.startsWith('/api')) {
    const isAuthApi = pathname.startsWith('/api/auth');
    if(!isAuthApi) {
        return new NextResponse('Unauthorized', { status: 401 });
    }
  }


  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
