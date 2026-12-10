import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import { StoreRefresh } from '@/components/layout/StoreRefresh';
import { StoreAnalytics } from '@/components/layout/StoreAnalytics';

export default function StoreLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <StoreRefresh />
      <StoreAnalytics />
      <div className="flex-1">{children}</div>
      <Footer />
    </div>
  );
}
