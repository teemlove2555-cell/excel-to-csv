'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/firebase';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useUser } from '@/firebase/provider';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isFormLoading, setFormIsLoading] = useState(false);
  const auth = useAuth();
  const { toast } = useToast();
  const router = useRouter();
  const { user, isUserLoading } = useUser();

  useEffect(() => {
    // If the user is already logged in and not loading, redirect to admin.
    if (!isUserLoading && user) {
      router.push('/admin');
    }
  }, [isUserLoading, user, router]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormIsLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email, password);
      toast({
        title: 'Login Successful',
        description: 'Redirecting to the dashboard...',
      });
      // The useEffect will handle the redirect.
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Login Failed',
        description: error.message,
      });
    } finally {
      setFormIsLoading(false);
    }
  };
  
  const handleGuestLogin = async () => {
    setFormIsLoading(true);
    try {
      await signInWithEmailAndPassword(auth, 'guest@example.com', 'guest123');
      toast({
        title: 'Login Successful',
        description: 'You are logged in as a guest.',
      });
       // The useEffect will handle the redirect.
    } catch (error: any) {
      // If guest account doesn't exist, create it.
      if (error.code === 'auth/user-not-found') {
        try {
          const { createUserWithEmailAndPassword } = await import('firebase/auth');
          await createUserWithEmailAndPassword(auth, 'guest@example.com', 'guest123');
          await signInWithEmailAndPassword(auth, 'guest@example.com', 'guest123');
           toast({
            title: 'Guest Account Created',
            description: 'Logged in as a guest.',
          });
          // The useEffect will handle the redirect.
        } catch (creationError: any) {
           toast({
            variant: 'destructive',
            title: 'Login Failed',
            description: creationError.message,
          });
        }
      } else {
        toast({
            variant: 'destructive',
            title: 'Login Failed',
            description: error.message,
          });
      }
    } finally {
      setFormIsLoading(false);
    }
  };

  // Show a global loading spinner while checking auth state or if user is already logged in.
  if (isUserLoading || user) {
    return (
      <div className="flex items-center justify-center h-screen">
        <Loader2 className="w-12 h-12 animate-spin text-primary" />
      </div>
    );
  }

  // If not loading and no user, show the login form.
  return (
    <div className="flex items-center justify-center min-h-screen bg-background">
      <Card className="w-full max-w-sm">
        <form onSubmit={handleLogin}>
          <CardHeader className="text-center">
            <CardTitle className="text-2xl">Login</CardTitle>
            <CardDescription>Enter your email below to login to your account.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="m@example.com"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={isFormLoading}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input 
                id="password" 
                type="password" 
                required 
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isFormLoading}
              />
            </div>
          </CardContent>
          <CardFooter className="flex flex-col gap-4">
            <Button type="submit" className="w-full" disabled={isFormLoading}>
              {isFormLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Sign In
            </Button>
            <Button type="button" variant="outline" className="w-full" onClick={handleGuestLogin} disabled={isFormLoading}>
              {isFormLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Continue as Guest
            </Button>
            <p className="text-center text-sm text-muted-foreground">
              Don&apos;t have an account?{' '}
              <Link href="/signup" className="underline">
                Sign up
              </Link>
            </p>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
