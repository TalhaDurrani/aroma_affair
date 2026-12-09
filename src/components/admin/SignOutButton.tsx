"use client";

import { useRouter } from 'next/navigation';
import { LogOut } from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import { Badge } from '@/components/ui/badge';

export function SignOutButton() {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={async () => {
        await supabase.auth.signOut();
        router.replace('/');
        router.refresh();
      }}
    >
      <Badge variant="outline" className="h-8 px-4 cursor-pointer hover:bg-destructive/10 gap-1">
        <LogOut className="w-3 h-3" /> Sign out
      </Badge>
    </button>
  );
}
