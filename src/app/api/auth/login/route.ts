
import { SignJWT } from 'jose';
import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET || 'default-secret-please-change');

// In a real application, you would fetch this from a database.
const USERS = [
    { email: 'admin@admin.com', password: 'admin1234', role: 'admin' },
    { email: 'user@example.com', password: 'password123', role: 'user' },
];

export async function POST(req: NextRequest) {
  try {
    const { email, password } = await req.json();

    const user = USERS.find((u) => u.email === email && u.password === password);

    if (!user) {
      return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
    }

    // Create session including the user's role
    const expirationTime = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
    const sessionPayload = {
      email: user.email,
      role: user.role,
      exp: Math.floor(expirationTime.getTime() / 1000),
    };
    
    const session = await new SignJWT(sessionPayload)
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt()
      .setExpirationTime('1h')
      .sign(JWT_SECRET);

    cookies().set('session', session, {
      expires: expirationTime,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      path: '/',
    });

    return NextResponse.json({ message: 'Login successful' });
  } catch (error) {
    return NextResponse.json({ error: 'An internal error occurred' }, { status: 500 });
  }
}
