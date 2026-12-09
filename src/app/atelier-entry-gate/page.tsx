"use client";

import { useState, Suspense } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase/client';
import { toast } from '@/hooks/use-toast';
import { Lock, Mail, Loader2, Eye, EyeOff } from 'lucide-react';

function AdminLoginForm() {
  const router = useRouter();
  const next = '/admin';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [show, setShow] = useState(false);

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
        .maybeSingle();

      if (adminError || !adminRecord) {
        await supabase.auth.signOut();
        throw new Error('not-admin');
      }

      toast({
        title: `Welcome, ${adminRecord.username}`,
        description: 'You are signed in.',
      });

      router.push(next);
      router.refresh();
    } catch {
      // Same message for a wrong password and a non-admin account, so the
      // page never tells anyone which emails exist.
      toast({
        variant: 'destructive',
        title: 'Sign-in failed',
        description: 'Invalid email or password.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-[960px] grid md:grid-cols-[1fr_1.05fr] gap-3 rise">
      <div className="velvet-bg rounded-[32px] text-white p-8 md:p-10 flex flex-col justify-between min-h-[220px] md:min-h-[520px]">
        <span className="w-14 h-14 rounded-full glass flex items-center justify-center t-script text-[1.9rem] leading-none pb-1">A</span>
        <div>
          <p className="t-label text-rose">Back office</p>
          <h1 className="t-display mt-3 text-[2.6rem] md:text-[3.2rem]">
            Welcome <span className="t-script text-rose text-[1.1em]">back.</span>
          </h1>
          <p className="mt-3 text-white/70 max-w-xs">Orders, fragrances, fees and coupons, all in one place.</p>
        </div>
      </div>

      <form onSubmit={handleLogin} className="card-soft p-7 md:p-10 flex flex-col justify-center">
        <h2 className="t-h2">Sign in</h2>
        <p className="text-ink-soft mt-1">Use your admin email and password.</p>

        <div className="mt-8 space-y-4">
          <div>
            <label htmlFor="email" className="input-label">Email</label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-soft" />
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input-soft pl-11"
              />
            </div>
          </div>
          <div>
            <label htmlFor="password" className="input-label">Password</label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-soft" />
              <input
                id="password"
                type={show ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input-soft pl-11 pr-12"
              />
              <button
                type="button"
                onClick={() => setShow((v) => !v)}
                aria-label={show ? 'Hide password' : 'Show password'}
                className="absolute right-2 top-1/2 -translate-y-1/2 icon-btn w-10 h-10 text-ink-soft hover:bg-sand"
              >
                {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </div>

        <button type="submit" disabled={loading} className="btn-dark w-full mt-7">
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Sign in'}
        </button>
      </form>
    </div>
  );
}

export default function AtelierEntryGatePage() {
  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-3 md:p-6">
      <Suspense fallback={
        <div className="flex items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-ink-soft" />
        </div>
      }>
        <AdminLoginForm />
      </Suspense>
    </div>
  );
}
