import type { Metadata, Viewport } from 'next';
import './globals.css';
import localFont from 'next/font/local';
import { Toaster } from '@/components/ui/toaster';
import { RevealObserver } from '@/components/motion/RevealObserver';
import { SITE_NAME, SITE_URL } from '@/lib/seo';

// Bundle the existing fonts so builds and visits can load them locally.
const display = localFont({
  src: './fonts/cormorant-garamond-500-italic.woff2',
  weight: '500',
  style: 'italic',
  variable: '--font-display',
  display: 'swap',
});
const sans = localFont({
  src: './fonts/outfit-300-700.woff2',
  weight: '300 700',
  variable: '--font-sans',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: SITE_NAME,
    template: `%s · ${SITE_NAME}`,
  },
  description:
    'Explore the Aroma Affaire fragrance collection and order perfume online for delivery across Pakistan.',
  icons: {
    icon: '/aroma_affair_logo.png',
    shortcut: '/aroma_affair_logo.png',
    apple: '/aroma_affair_logo.png',
  },
};

export const viewport: Viewport = {
  themeColor: '#F7F4F1',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable}`}>
      <body className="font-sans antialiased min-h-screen flex flex-col">
        {children}
        <Toaster />
        <RevealObserver />
      </body>
    </html>
  );
}
