import { readStoreSettings } from '@/lib/supabase/queries/settings';
import { isOrderEmailConfigured } from '@/lib/order-receipt';
import Checkout from './Checkout';

export const dynamic = 'force-dynamic';

export default async function CheckoutPage() {
  return <Checkout initialSettings={await readStoreSettings()} emailReceiptsEnabled={isOrderEmailConfigured()} />;
}
