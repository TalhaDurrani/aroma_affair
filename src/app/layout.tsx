import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Cormorant_Garamond, Outfit } from 'next/font/google';
import { Toaster } from '@/components/ui/toaster';
import { RevealObserver } from '@/components/motion/RevealObserver';

// Self-hosted at build time: no request to Google from visitors' browsers.
// Outfit, a soft geometric sans, carries the interface. Cormorant italic
// appears only as an accent word and in the wordmark.
const display = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['500'],
  style: ['italic'],
  variable: '--font-display',
  display: 'swap',
});
const sans = Outfit({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700'],
  variable: '--font-sans',
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: 'Aroma Affaire, Maison de Parfum',
    template: '%s · Aroma Affaire',
  },
  description:
    'Eaux de parfum composed in small batches. Cash on delivery across Pakistan.',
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
