'use server';

import { NextApiRequest, NextApiResponse } from 'next';
import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

if (getApps().length === 0) {
  initializeApp();
}

export async function POST(req: Request) {
  const { idToken } = await req.json();

  if (!idToken) {
    return new Response('ID token is required', { status: 400 });
  }

  const expiresIn = 60 * 60 * 24 * 5 * 1000; // 5 days

  try {
    const sessionCookie = await getAuth().createSessionCookie(idToken, { expiresIn });

    const options = {
      name: 'session',
      value: sessionCookie,
      maxAge: expiresIn,
      httpOnly: true,
      secure: true,
    };

    const response = new Response(JSON.stringify({ status: 'success' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
    });
    
    // Set cookie on the response
    response.headers.append('Set-Cookie', `${options.name}=${options.value}; Max-Age=${options.maxAge}; Path=/; HttpOnly; Secure`);

    return response;
  } catch (error) {
    console.error('Error creating session cookie:', error);
    return new Response('Failed to create session', { status: 401 });
  }
}
