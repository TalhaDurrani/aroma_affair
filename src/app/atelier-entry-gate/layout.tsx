import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Sign in',
  robots: { index: false, follow: false },
};

export default function AdminSignInLayout({ children }: { children: React.ReactNode }) {
  return children;
}
