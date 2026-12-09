"use client";

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ArrowLeft, Loader2, Calendar, Phone, Mail, MapPin, Gift, AlertCircle } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { Order, OrderStatus } from '@/lib/types';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { OrderTotals } from '@/components/order/OrderTotals';
import { formatPKR } from '@/lib/utils';
import { GlassSelect, type GlassOption } from '@/components/ui/glass-select';

const PAGE_SIZE = 25;

const statusList: OrderStatus[] = ['pending', 'confirmed_via_call', 'shipped', 'delivered', 'returned', 'cancelled'];

const STATUS_OPTIONS: GlassOption<OrderStatus>[] = [
  { value: 'pending', label: 'Pending', dot: 'bg-amber-500' },
  { value: 'confirmed_via_call', label: 'Confirmed', dot: 'bg-sky-500' },
  { value: 'shipped', label: 'Shipped', dot: 'bg-violet-500' },
  { value: 'delivered', label: 'Delivered', dot: 'bg-emerald-500' },
  { value: 'returned', label: 'Returned', dot: 'bg-orange-500' },
  { value: 'cancelled', label: 'Cancelled', dot: 'bg-rose' },
];

const statusColors = {
  pending: 'bg-yellow-500/20 text-yellow-500 border-yellow-500/30',
  confirmed_via_call: 'bg-blue-500/20 text-blue-500 border-blue-500/30',
  shipped: 'bg-purple-500/20 text-purple-500 border-purple-500/30',
  delivered: 'bg-green-500/20 text-green-500 border-green-500/30',
  returned: 'bg-orange-500/20 text-orange-500 border-orange-500/30',
  cancelled: 'bg-red-500/20 text-red-500 border-red-500/30',
};

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<OrderStatus | 'All'>('All');
  
  // Detailed Modal view state
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);

  const fetchOrders = useCallback(() => {
    setLoading(true);
    const filterQuery = statusFilter !== 'All' ? `&status=${statusFilter}` : '';
    fetch(`/api/orders?page=${page}&pageSize=${PAGE_SIZE}${filterQuery}`)
      .then(res => res.json())
      .then(data => {
        if (data && Array.isArray(data.orders)) {
          setOrders(data.orders);
          setTotalCount(data.total);
        }
      })
      .catch(err => toast({ title: 'Error', description: 'Failed to fetch orders' }))
      .finally(() => setLoading(false));
  }, [page, statusFilter]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const handleUpdateStatus = async (orderId: string, newStatus: OrderStatus) => {
    setUpdatingStatusId(orderId);
    try {
      const res = await fetch(`/api/orders/${orderId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus })
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to update status');
      }
      
      toast({ title: 'Success', description: `Order status updated to ${newStatus}.` });
      
      // Update local state
      setOrders(orders.map(o => o.id === orderId ? { ...o, status: newStatus } : o));
      if (selectedOrder?.id === orderId) {
        setSelectedOrder({ ...selectedOrder, status: newStatus });
      }
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Error', description: error.message });
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const handleViewDetails = async (order: Order) => {
    setSelectedOrder(order);
    setDetailModalOpen(true);
    // Fetch items details for the selected order
    try {
      const res = await fetch(`/api/orders/${order.id}`);
      if (res.ok) {
        const fullOrder = await res.json();
        setSelectedOrder(fullOrder);
      }
    } catch (e) {
      console.error('Failed to load full order items:', e);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="h-20 border-b flex items-center px-8 bg-card justify-between">
        <div className="flex items-center gap-4">
          <Link href="/admin">
            <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-foreground" aria-label="Back to dashboard">
              <ArrowLeft className="w-5 h-5" />
            </Button>
          </Link>
          <h1 className="text-2xl font-headline font-bold">Order Fulfilment</h1>
        </div>
        <div className="text-xs text-muted-foreground uppercase font-bold tracking-widest">
          {totalCount} Total Orders
        </div>
      </header>

      <main className="p-8 container mx-auto space-y-6">
        {/* Status Filters */}
        <div className="flex gap-2 overflow-x-auto pb-4 no-scrollbar border-b border-primary/10">
          {['All', ...statusList].map(status => (
            <button
              key={status}
              onClick={() => {
                setStatusFilter(status as any);
                setPage(1);
              }}
              className={`px-4 py-2 text-[10px] font-bold uppercase tracking-widest transition-all ${
                statusFilter === status
                  ? 'border border-primary text-primary bg-primary/5'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {status === 'confirmed_via_call' ? 'Confirmed (Call)' : status}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="flex justify-center items-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        ) : orders.length === 0 ? (
          <div className="text-center py-20 text-muted-foreground border border-dashed border-primary/20 bg-card/5">
            <AlertCircle className="w-8 h-8 mx-auto text-muted-foreground mb-4" />
            <p>No orders found matching this filter.</p>
          </div>
        ) : (
          <div className="bg-card border border-primary/5 divide-y overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[800px]">
              <thead>
                <tr className="bg-secondary/10 text-[9px] uppercase font-bold tracking-widest text-muted-foreground border-b border-primary/10">
                  <th className="p-4">Order ID</th>
                  <th className="p-4">Customer</th>
                  <th className="p-4">City</th>
                  <th className="p-4">Date</th>
                  <th className="p-4">Amount</th>
                  <th className="p-4">Gift</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-primary/5 text-sm">
                {orders.map(order => (
                  <tr key={order.id} className="hover:bg-muted/10 transition-colors">
                    <td className="p-4 font-bold text-xs text-primary">{order.id}</td>
                    <td className="p-4">
                      <div className="font-bold">{order.customerName}</div>
                      <div className="text-[10px] text-muted-foreground font-mono">{order.phone}</div>
                    </td>
                    <td className="p-4 uppercase text-xs tracking-wider">{order.city}</td>
                    <td className="p-4 text-xs text-muted-foreground">
                      {order.createdAt ? new Date(order.createdAt).toLocaleDateString() : 'N/A'}
                    </td>
                    <td className="p-4 font-bold">{formatPKR(order.totalAmount)}</td>
                    <td className="p-4">
                      {order.giftWrap ? (
                        <Badge variant="outline" className="border-pink-500/30 text-pink-400 bg-pink-500/5 text-[9px] uppercase font-bold px-1.5 py-0.5">Yes</Badge>
                      ) : (
                        <span className="text-muted-foreground text-xs">—</span>
                      )}
                    </td>
                    <td className="p-4">
                      <Badge variant="outline" className={`text-[9px] uppercase font-bold tracking-wider px-2 py-0.5 ${statusColors[order.status]}`}>
                        {order.status === 'confirmed_via_call' ? 'Confirmed' : order.status}
                      </Badge>
                    </td>
                    <td className="p-4 text-right space-x-2">
                      <GlassSelect
                        variant="compact"
                        ariaLabel={`Status for order ${order.id}`}
                        value={order.status}
                        disabled={updatingStatusId === order.id}
                        onValueChange={(st) => handleUpdateStatus(order.id, st)}
                        options={STATUS_OPTIONS}
                        align="end"
                        className="w-[9.5rem] mr-2 align-middle"
                      />
                      <Button onClick={() => handleViewDetails(order)} size="sm" variant="outline" className="rounded-none text-xs uppercase tracking-widest font-bold h-8 border-primary/20 hover:bg-primary/10">
                        Details
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination buttons */}
        {!loading && totalCount > PAGE_SIZE && (
          <div className="flex justify-between items-center pt-4">
            <Button
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
              className="rounded-none uppercase tracking-widest font-bold text-xs"
            >
              Prev Page
            </Button>
            <span className="text-xs uppercase font-bold text-muted-foreground tracking-widest">Page {page}</span>
            <Button
              disabled={page * PAGE_SIZE >= totalCount}
              onClick={() => setPage(page + 1)}
              className="rounded-none uppercase tracking-widest font-bold text-xs"
            >
              Next Page
            </Button>
          </div>
        )}
      </main>

      {/* Details modal */}
      <Dialog open={detailModalOpen} onOpenChange={setDetailModalOpen}>
        <DialogContent className="max-w-2xl bg-card border border-primary/20 rounded-none text-foreground max-h-[85vh] overflow-y-auto">
          {selectedOrder && (
            <>
              <DialogHeader className="border-b pb-4">
                <div className="flex justify-between items-start">
                  <div>
                    <h2 className="text-2xl font-headline font-bold luxury-text-gradient">Order Specifications</h2>
                    <p className="text-xs text-muted-foreground font-mono mt-1">ID: {selectedOrder.id}</p>
                  </div>
                  <Badge variant="outline" className={`text-xs uppercase font-bold tracking-wider px-3 py-1 ${statusColors[selectedOrder.status]}`}>
                    {selectedOrder.status}
                  </Badge>
                </div>
              </DialogHeader>

              <div className="py-6 space-y-6">
                {/* Contact and address grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-4">
                    <h3 className="text-xs font-bold uppercase tracking-widest text-primary border-b pb-1">Client Profile</h3>
                    <div className="space-y-2.5 text-sm">
                      <p className="font-bold text-lg">{selectedOrder.customerName}</p>
                      <p className="flex items-center gap-2 text-muted-foreground">
                        <Phone className="w-4 h-4 text-primary" /> {selectedOrder.phone}
                      </p>
                      <p className="flex items-center gap-2 text-muted-foreground">
                        <Mail className="w-4 h-4 text-primary text-xs" /> {selectedOrder.email}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <h3 className="text-xs font-bold uppercase tracking-widest text-primary border-b pb-1">Fulfilment Address</h3>
                    <div className="space-y-2 text-sm text-muted-foreground">
                      <p className="flex items-start gap-2">
                        <MapPin className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                        <span>
                          {selectedOrder.address}<br />
                          {selectedOrder.city}, Pakistan
                        </span>
                      </p>
                    </div>
                  </div>
                </div>

                {/* Gift wraps */}
                {selectedOrder.giftWrap && (
                  <div className="p-4 border border-pink-500/20 bg-pink-500/5 text-sm space-y-2">
                    <p className="font-bold flex items-center gap-2 text-pink-400 uppercase tracking-wider text-xs">
                      <Gift className="w-4 h-4" /> Luxury Gift Wrapping Requested
                    </p>
                    {selectedOrder.giftMessage && (
                      <p className="italic text-muted-foreground">&quot; {selectedOrder.giftMessage} &quot;</p>
                    )}
                  </div>
                )}

                {selectedOrder.notes && (
                  <div className="p-4 border border-primary/10 bg-secondary/5 text-sm space-y-1">
                    <p className="font-bold text-xs uppercase tracking-wider text-muted-foreground">Delivery Instructions</p>
                    <p className="text-muted-foreground">{selectedOrder.notes}</p>
                  </div>
                )}

                {/* Order Items */}
                <div className="space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-widest text-primary border-b pb-1">Purchased Fragrances</h3>
                  <div className="divide-y divide-primary/5">
                    {selectedOrder.items && selectedOrder.items.map(item => (
                      <div key={item.id} className="py-3 flex justify-between items-center text-sm">
                        <div>
                          <p className="font-bold">{item.name}</p>
                          <p className="text-xs text-muted-foreground uppercase">{item.variantSize} x {item.quantity}</p>
                        </div>
                        <p className="font-bold text-primary">{formatPKR(item.price_at_purchase * item.quantity)}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Price breakdown */}
                <div className="border-t pt-4">
                  <OrderTotals order={selectedOrder} totalLabel="Total Amount" />
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
