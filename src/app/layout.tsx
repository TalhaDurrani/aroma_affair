
import type {Metadata} from 'next';
import './globals.css';
import { Playfair_Display, PT_Sans } from 'next/font/google';
import { Toaster } from "@/components/ui/toaster";

// Self-hosted at build time: no request to Google from visitors' browsers.
const headline = Playfair_Display({
  subsets: ['latin'],
  weight: ['400', '600', '700', '800'],
  variable: '--font-headline',
  display: 'swap',
});
const body = PT_Sans({
  subsets: ['latin'],
  weight: ['400', '700'],
  variable: '--font-body',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Aroma Affaires Atelier | Luxury Fragrances',
  description: 'Experience the essence of elegance with our premium perfume collections.',
  icons: {
    icon: '/aroma_affair_logo.png',
    shortcut: '/aroma_affair_logo.png',
    apple: '/aroma_affair_logo.png',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`dark ${headline.variable} ${body.variable}`}>
      <body className="font-body antialiased min-h-screen flex flex-col">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
