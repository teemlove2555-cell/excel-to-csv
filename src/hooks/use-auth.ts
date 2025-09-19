
"use client";

import { useState, useEffect } from 'react';
import { jwtDecode } from 'jwt-decode';

interface User {
  email: string;
  role: 'admin' | 'user';
}

function getCookie(name: string): string | undefined {
  const value = `; ${document.cookie}`;
  const parts = value.split(`; ${name}=`);
  if (parts.length === 2) {
    return parts.pop()?.split(';').shift();
  }
}

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    // This code runs only on the client side
    const sessionCookie = getCookie('session');
    if (sessionCookie) {
      try {
        const decodedToken = jwtDecode<{ email: string; role: 'admin' | 'user' }>(sessionCookie);
        setUser({ email: decodedToken.email, role: decodedToken.role });
      } catch (error) {
        console.error("Failed to decode session token:", error);
        setUser(null);
      }
    }
  }, []);

  return { user };
}
