"use client";

import { useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { createBrowserClient } from '@supabase/ssr';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from '@/hooks/use-toast';
import { Lock, Mail, Loader2 } from 'lucide-react';

function AdminLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get('next') || '/admin';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)!
  );

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      // 1. Sign in with Supabase Auth
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;

      // 2. Check if this user exists in the dedicated admins table
      const { data: adminRecord, error: adminError } = await supabase
        .from('admins')
        .select('id, username')
        .eq('id', data.user.id)
        .single();

      if (adminError || !adminRecord) {
        await supabase.auth.signOut();
        throw new Error('Access denied. This portal is for authorized administrators only.');
      }

      toast({
        title: `Welcome, ${adminRecord.username}`,
        description: 'Signed in to the Atelier Management System.',
      });

      router.push(next);
      router.refresh();
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Access Denied',
        description: error.message || 'Invalid credentials or insufficient permissions.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md">
      {/* Subtle branding - no visible "Admin Login" headline */}
      <div className="text-center mb-10 space-y-2">
        <div className="w-16 h-px bg-primary mx-auto mb-6" />
        <p className="text-[10px] font-bold tracking-[0.5em] uppercase text-primary">Atelier Management</p>
        <h1 className="text-3xl font-headline font-bold">Secure Access</h1>
        <p className="text-xs text-muted-foreground">Authorized personnel only</p>
      </div>

      <form onSubmit={handleLogin} className="space-y-5 bg-card border border-primary/10 p-8">
        <div className="space-y-2">
          <Label htmlFor="email" className="text-[10px] uppercase font-bold tracking-widest flex items-center gap-2">
            <Mail className="w-3 h-3 text-primary" /> Email
          </Label>
          <Input
            id="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="rounded-none h-12 bg-background"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="password" className="text-[10px] uppercase font-bold tracking-widest flex items-center gap-2">
            <Lock className="w-3 h-3 text-primary" /> Password
          </Label>
          <Input
            id="password"
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="rounded-none h-12 bg-background"
          />
        </div>

        <Button
          type="submit"
          disabled={loading}
          className="w-full h-12 rounded-none uppercase tracking-[0.3em] font-bold text-xs mt-2"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
          Enter
        </Button>
      </form>

      <p className="text-center text-[9px] text-muted-foreground/40 uppercase tracking-widest mt-8">
        © Aroma Affaires Atelier
      </p>
    </div>
  );
}

export default function AtelierEntryGatePage() {
  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center px-4">
      <Suspense fallback={
        <div className="flex items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
        </div>
      }>
        <AdminLoginForm />
      </Suspense>
    </div>
  );
}
