'use server';

import { NextApiResponse } from 'next';

export async function POST(req: Request) {
  const options = {
    name: 'session',
    value: '',
    maxAge: -1, // Expire the cookie immediately
    httpOnly: true,
    secure: true,
  };

  const response = new Response(JSON.stringify({ status: 'success' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
  });
  
  response.headers.append('Set-Cookie', `${options.name}=${options.value}; Max-Age=${options.maxAge}; Path=/; HttpOnly; Secure`);

  return response;
}
