
"use client";

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Package, ShoppingBag, Banknote, AlertTriangle, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Order, Product, OrderStatus } from '@/lib/types';
import Image from 'next/image';
import { formatPKR } from '@/lib/utils';
import { SignOutButton } from '@/components/admin/SignOutButton';

// A size counts as low on stock at or below this many units.
const LOW_STOCK_UNITS = 3;

export default function AdminDashboard() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch('/api/orders?pageSize=50').then(res => res.json()),
      fetch('/api/admin/products').then(res => res.json())
    ]).then(([ordersData, productsData]) => {
      if (ordersData && Array.isArray(ordersData.orders)) {
        setOrders(ordersData.orders);
      }
      if (Array.isArray(productsData)) {
        setProducts(productsData);
      }
    }).catch(err => {
      console.error('Failed to load admin stats:', err);
    }).finally(() => {
      setLoading(false);
    });
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  
  // Cancelled and returned orders bring in no money.
  const totalRevenue = orders
    .filter(o => o.status !== 'cancelled' && o.status !== 'returned')
    .reduce((acc, o) => acc + o.totalAmount, 0);
  const totalSales = orders.length;
  const lowStockSizes = products
    .filter(p => p.is_active)
    .flatMap(p => p.variants.filter(v => v.is_active && v.stock <= LOW_STOCK_UNITS));
  
  const statusColors: Record<OrderStatus, string> = {
    pending: 'bg-yellow-500/20 text-yellow-500',
    confirmed_via_call: 'bg-blue-500/20 text-blue-500',
    shipped: 'bg-purple-500/20 text-purple-500',
    delivered: 'bg-green-500/20 text-green-500',
    returned: 'bg-orange-500/20 text-orange-500',
    cancelled: 'bg-red-500/20 text-red-500',
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="h-20 border-b flex items-center px-8 bg-card justify-between">
        <h1 className="text-2xl font-headline font-bold">Atelier Dashboard</h1>
        <div className="flex gap-4">
          <Link href="/admin/products">
            <Badge variant="outline" className="h-8 px-4 border-primary text-primary cursor-pointer hover:bg-primary/10">Manage Products</Badge>
          </Link>
          <Link href="/admin/orders">
            <Badge variant="outline" className="h-8 px-4 cursor-pointer hover:bg-primary/10">Orders</Badge>
          </Link>
          <Link href="/admin/settings">
            <Badge variant="outline" className="h-8 px-4 cursor-pointer hover:bg-primary/10">Fees &amp; Coupons</Badge>
          </Link>
          <Link href="/">
            <Badge variant="outline" className="h-8 px-4 cursor-pointer">View Store</Badge>
          </Link>
          <SignOutButton />
        </div>
      </header>

      <main className="p-8 space-y-8 container mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <Card className="rounded-none border-l-4 border-l-primary">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Total Revenue</CardTitle>
              <Banknote className="w-4 h-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold font-headline">{formatPKR(totalRevenue)}</div>
              <p className="text-[10px] text-muted-foreground mt-1">Last {totalSales} orders, excluding cancelled and returned</p>
            </CardContent>
          </Card>
          
          <Card className="rounded-none border-l-4 border-l-blue-500">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Total Orders</CardTitle>
              <ShoppingBag className="w-4 h-4 text-blue-500" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold font-headline">{totalSales}</div>
              <p className="text-[10px] text-muted-foreground mt-1">Most recent orders loaded</p>
            </CardContent>
          </Card>

          <Card className="rounded-none border-l-4 border-l-purple-500">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Products</CardTitle>
              <Package className="w-4 h-4 text-purple-500" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold font-headline">{products.filter(p => p.is_active).length}</div>
              <p className="text-[10px] text-muted-foreground mt-1">Live in store ({products.length} in total)</p>
            </CardContent>
          </Card>

          <Card className="rounded-none border-l-4 border-l-green-500">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Low Stock</CardTitle>
              <AlertTriangle className="w-4 h-4 text-green-500" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold font-headline">{lowStockSizes.length}</div>
              <p className="text-[10px] text-muted-foreground mt-1">Sizes with {LOW_STOCK_UNITS} or fewer units</p>
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <Card className="rounded-none">
            <CardHeader className="border-b">
              <CardTitle className="font-headline">Recent Orders</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="divide-y">
                {orders.length === 0 ? (
                  <p className="p-8 text-center text-muted-foreground">No orders yet.</p>
                ) : (
                  orders.slice(0, 5).map(order => (
                    <div key={order.id} className="flex items-center justify-between p-4 hover:bg-muted/30">
                      <div>
                        <p className="font-bold text-sm">{order.customerName}</p>
                        <p className="text-xs text-muted-foreground">{order.id} • {new Date(order.createdAt).toLocaleDateString()}</p>
                      </div>
                      <div className="flex items-center gap-4">
                        <span className={`text-[10px] font-bold uppercase tracking-widest px-2 py-1 ${statusColors[order.status]}`}>
                          {order.status}
                        </span>
                        <p className="font-bold text-sm">{formatPKR(order.totalAmount)}</p>
                        <ChevronRight className="w-4 h-4 text-muted-foreground" />
                      </div>
                    </div>
                  ))
                )}
              </div>
              <div className="p-4 bg-muted/20 border-t text-center">
                 <Link href="/admin/orders" className="text-xs font-bold uppercase tracking-widest text-primary hover:underline">View All Orders</Link>
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-none">
            <CardHeader className="border-b">
              <CardTitle className="font-headline">Inventory Status</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
               <div className="divide-y">
                 {products.map(product => (
                   <div key={product.id} className="p-4 flex items-center justify-between">
                     <div className="flex items-center gap-3">
                        <div className="w-10 h-10 relative bg-muted border">
                           {product.images?.[0] && (
                             <Image src={product.images[0]} alt={product.name} fill className="object-cover" />
                           )}
                        </div>
                        <div>
                          <p className="font-bold text-sm">{product.name}</p>
                          <p className="text-[10px] text-muted-foreground uppercase">
                            {product.category}{!product.is_active && ' · Hidden'}
                          </p>
                        </div>
                     </div>
                     <div className="text-right">
                        <p className="font-bold text-sm">{product.variants.reduce((acc, v) => acc + v.stock, 0)} Units</p>
                        <p className="text-[10px] text-muted-foreground uppercase">Across {product.variants.length} Sizes</p>
                     </div>
                   </div>
                 ))}
               </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
