'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ChefHat,
  Clock,
  Bike,
  Store,
  UtensilsCrossed,
  Check,
  ArrowRight,
  RefreshCw,
  Banknote,
  Building2,
  CreditCard,
  AlertCircle,
  MapPin,
  ExternalLink,
} from 'lucide-react';
import { Order, OrderStatus } from '@/types/database';
import { formatCurrency, formatOrderNumber } from '@/lib/utils/format';
import { getGoogleMapsUrl } from '@/lib/utils/geo';
import { MOCK_ORDERS, getBusinessData } from '@/lib/mockData';
import { createClient } from '@/lib/supabase/client';

function StaffKdsContent() {
  const routeParams = useParams();
  const negocio = (routeParams?.negocio as string) || 'mankerz-burger';
  const tenantData = getBusinessData(negocio);

  const [orders, setOrders] = useState<Order[]>(tenantData.orders);
  const [filterType, setFilterType] = useState<string>('all');
  const [audioEnabled, setAudioEnabled] = useState(true);

  // Load orders & subscribe to Supabase Realtime
  useEffect(() => {
    let channel: any = null;

    async function loadOrders() {
      const fallback = getBusinessData(negocio);
      try {
        const supabase = createClient();
        const { data: biz } = await supabase
          .from('businesses')
          .select('id')
          .eq('slug', negocio)
          .single();

        if (biz) {
          const { data: dbOrders } = await supabase
            .from('orders')
            .select('*')
            .eq('business_id', biz.id)
            .in('status', ['pending', 'preparing', 'ready', 'waiting_delivery'])
            .order('created_at', { ascending: true });

          if (dbOrders && dbOrders.length > 0) {
            setOrders(dbOrders);
          }
        } else {
          setOrders(fallback.orders);
        }

        // Realtime listener
        channel = supabase
          .channel('staff-kds-realtime')
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'orders' },
            (payload) => {
              if (payload.eventType === 'INSERT') {
                const newOrder = payload.new as Order;
                setOrders((prev) => [newOrder, ...prev]);
                // Visual / audio chime can play here
              } else if (payload.eventType === 'UPDATE') {
                const updated = payload.new as Order;
                setOrders((prev) => {
                  if (['delivered', 'cancelled'].includes(updated.status)) {
                    return prev.filter((o) => o.id !== updated.id);
                  }
                  return prev.map((o) => (o.id === updated.id ? updated : o));
                });
              } else if (payload.eventType === 'DELETE') {
                setOrders((prev) => prev.filter((o) => o.id !== payload.old.id));
              }
            }
          )
          .subscribe();
      } catch (err) {
        console.warn('Staff KDS using mock orders:', err);
      }
    }

    loadOrders();

    return () => {
      if (channel) {
        const supabase = createClient();
        supabase.removeChannel(channel);
      }
    };
  }, [negocio]);

  // Quick 1-click status advance
  const advanceOrderStatus = async (order: Order, nextStatus: OrderStatus) => {
    // Optimistic UI update
    setOrders((prev) => {
      if (['delivered', 'cancelled'].includes(nextStatus)) {
        return prev.filter((o) => o.id !== order.id);
      }
      return prev.map((o) => (o.id === order.id ? { ...o, status: nextStatus } : o));
    });

    try {
      const supabase = createClient();
      await supabase
        .from('orders')
        .update({ status: nextStatus, updated_at: new Date().toISOString() })
        .eq('id', order.id);
    } catch (err) {
      console.warn('Update order status error:', err);
    }
  };

  // Filter orders by modality
  const filteredOrders = orders.filter((o) => {
    if (filterType === 'all') return true;
    return o.order_type === filterType;
  });

  // Kanban Columns
  const pendingOrders = filteredOrders.filter((o) => o.status === 'pending');
  const preparingOrders = filteredOrders.filter((o) => o.status === 'preparing');
  const readyOrders = filteredOrders.filter(
    (o) => o.status === 'ready' || o.status === 'waiting_delivery'
  );

  const getElapsedTimeMinutes = (dateString: string) => {
    return Math.max(0, Math.round((Date.now() - new Date(dateString).getTime()) / (1000 * 60)));
  };

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100 flex flex-col">
      {/* Top Bar Desktop-first */}
      <header className="bg-[#18181B] border-b border-zinc-800 px-6 py-3 flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="w-9 h-9 rounded-xl bg-accent text-black font-extrabold flex items-center justify-center text-base shadow-md shadow-accent/20">
              <ChefHat className="w-5 h-5" />
            </span>
            <div>
              <h1 className="font-extrabold text-white text-base tracking-tight">
                KDS Cocina & Mostrador
              </h1>
              <span className="text-[11px] text-zinc-400 font-medium">@{negocio}</span>
            </div>
          </div>

          {/* Quick Filters */}
          <div className="hidden sm:flex items-center gap-1.5 ml-4 bg-zinc-900 border border-zinc-800 p-1 rounded-2xl">
            <button
              onClick={() => setFilterType('all')}
              className={`px-3 py-1 rounded-xl text-xs font-semibold transition ${
                filterType === 'all'
                  ? 'bg-zinc-800 text-white shadow-sm'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Todos ({orders.length})
            </button>
            <button
              onClick={() => setFilterType('delivery')}
              className={`px-3 py-1 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 ${
                filterType === 'delivery'
                  ? 'bg-accent/20 text-accent border border-accent/30'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Bike className="w-3 h-3" />
              <span>Delivery</span>
            </button>
            <button
              onClick={() => setFilterType('dine_in')}
              className={`px-3 py-1 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 ${
                filterType === 'dine_in'
                  ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <UtensilsCrossed className="w-3 h-3" />
              <span>Salón</span>
            </button>
            <button
              onClick={() => setFilterType('takeaway')}
              className={`px-3 py-1 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 ${
                filterType === 'takeaway'
                  ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Store className="w-3 h-3" />
              <span>Retiro</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href={`/${negocio}/admin`}
            className="text-xs text-zinc-400 hover:text-white transition px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800"
          >
            Panel Admin
          </Link>
          <Link
            href={`/${negocio}/delivery`}
            className="text-xs text-accent font-semibold hover:bg-accent/10 transition px-3 py-1.5 rounded-xl border border-accent/30 flex items-center gap-1.5"
          >
            <Bike className="w-3.5 h-3.5" />
            <span>Vista Delivery</span>
          </Link>
        </div>
      </header>

      {/* Kanban Board Columns (Desktop-first) */}
      <main className="flex-1 p-4 sm:p-6 grid grid-cols-1 md:grid-cols-3 gap-5 overflow-x-auto">
        {/* Column 1: Pendientes */}
        <div className="bg-[#121215] border border-zinc-800/90 rounded-3xl flex flex-col max-h-[calc(100vh-5rem)] overflow-hidden shadow-2xl">
          <div className="p-4 border-b border-zinc-800 flex items-center justify-between bg-zinc-900/50">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-zinc-400 animate-pulse" />
              <h2 className="font-bold text-white text-sm uppercase tracking-wider">
                Pendientes
              </h2>
            </div>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-zinc-800 text-zinc-300">
              {pendingOrders.length}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {pendingOrders.length === 0 ? (
              <div className="text-center py-12 text-zinc-600 text-xs">
                Sin pedidos pendientes de aceptación
              </div>
            ) : (
              pendingOrders.map((order) => (
                <KdsOrderCard
                  key={order.id}
                  order={order}
                  elapsedMinutes={getElapsedTimeMinutes(order.created_at)}
                  actionButton={
                    <button
                      onClick={() => advanceOrderStatus(order, 'preparing')}
                      className="w-full py-2.5 px-4 bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs rounded-xl transition flex items-center justify-center gap-1.5 shadow-md shadow-amber-500/20"
                    >
                      <span>Comenzar a Preparar</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  }
                />
              ))
            )}
          </div>
        </div>

        {/* Column 2: En Preparación */}
        <div className="bg-[#121215] border border-zinc-800/90 rounded-3xl flex flex-col max-h-[calc(100vh-5rem)] overflow-hidden shadow-2xl">
          <div className="p-4 border-b border-zinc-800 flex items-center justify-between bg-zinc-900/50">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse" />
              <h2 className="font-bold text-white text-sm uppercase tracking-wider">
                En Cocina / Preparación
              </h2>
            </div>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20">
              {preparingOrders.length}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {preparingOrders.length === 0 ? (
              <div className="text-center py-12 text-zinc-600 text-xs">
                La cocina está al día. No hay pedidos marchando.
              </div>
            ) : (
              preparingOrders.map((order) => (
                <KdsOrderCard
                  key={order.id}
                  order={order}
                  elapsedMinutes={getElapsedTimeMinutes(order.created_at)}
                  actionButton={
                    order.order_type === 'delivery' ? (
                      <button
                        onClick={() => advanceOrderStatus(order, 'waiting_delivery')}
                        className="w-full py-2.5 px-4 bg-accent hover:bg-accent-hover text-black font-bold text-xs rounded-xl transition flex items-center justify-center gap-1.5 shadow-md shadow-accent/20"
                      >
                        <span>Listo para Delivery</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <button
                        onClick={() => advanceOrderStatus(order, 'delivered')}
                        className="w-full py-2.5 px-4 bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs rounded-xl transition flex items-center justify-center gap-1.5 shadow-md shadow-emerald-500/20"
                      >
                        <span>
                          {order.order_type === 'dine_in' ? 'Servir en Mesa' : 'Entregar en Mostrador'}
                        </span>
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    )
                  }
                />
              ))
            )}
          </div>
        </div>

        {/* Column 3: Listos / Esperando Delivery */}
        <div className="bg-[#121215] border border-zinc-800/90 rounded-3xl flex flex-col max-h-[calc(100vh-5rem)] overflow-hidden shadow-2xl">
          <div className="p-4 border-b border-zinc-800 flex items-center justify-between bg-zinc-900/50">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
              <h2 className="font-bold text-white text-sm uppercase tracking-wider">
                Listos / Esperando Delivery
              </h2>
            </div>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              {readyOrders.length}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {readyOrders.length === 0 ? (
              <div className="text-center py-12 text-zinc-600 text-xs">
                No hay pedidos en espera de cadete
              </div>
            ) : (
              readyOrders.map((order) => (
                <KdsOrderCard
                  key={order.id}
                  order={order}
                  elapsedMinutes={getElapsedTimeMinutes(order.created_at)}
                  actionButton={
                    <div className="flex items-center justify-between p-2.5 bg-yellow-500/10 border border-yellow-500/30 rounded-xl text-yellow-300 text-xs font-semibold">
                      <span className="flex items-center gap-1.5">
                        <Bike className="w-4 h-4 animate-bounce" />
                        Disponible en Vista Cadetes
                      </span>
                      <button
                        onClick={() => advanceOrderStatus(order, 'delivered')}
                        className="px-2 py-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-lg text-[10px]"
                        title="Forzar entrega manual"
                      >
                        Entregar
                      </button>
                    </div>
                  }
                />
              ))
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

// Individual KDS Order Card
function KdsOrderCard({
  order,
  elapsedMinutes,
  actionButton,
}: {
  order: Order;
  elapsedMinutes: number;
  actionButton: React.ReactNode;
}) {
  // Modality Badge Styling
  const getModalityBadge = () => {
    switch (order.order_type) {
      case 'delivery':
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-extrabold bg-accent text-black shadow-sm flex items-center gap-1">
            <Bike className="w-3.5 h-3.5" /> DELIVERY
          </span>
        );
      case 'dine_in':
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-extrabold bg-blue-500 text-white shadow-sm flex items-center gap-1">
            <UtensilsCrossed className="w-3.5 h-3.5" /> MESA {order.table_number || 'S/N'}
          </span>
        );
      case 'takeaway':
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-extrabold bg-emerald-500 text-black shadow-sm flex items-center gap-1">
            <Store className="w-3.5 h-3.5" /> RETIRO
          </span>
        );
    }
  };

  const isUrgent = elapsedMinutes > 30;

  return (
    <div
      className={`bg-[#18181B] border rounded-2xl p-4 space-y-3.5 shadow-lg transition ${
        isUrgent ? 'border-red-500/50 shadow-red-950/20' : 'border-zinc-800 hover:border-zinc-700'
      }`}
    >
      {/* Header: Order Number & Modality & Time */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-base font-black text-white font-mono">
            {formatOrderNumber(order.order_number)}
          </span>
          {getModalityBadge()}
        </div>

        <div
          className={`flex items-center gap-1 text-xs font-mono font-bold ${
            isUrgent ? 'text-red-400' : 'text-zinc-400'
          }`}
        >
          <Clock className="w-3.5 h-3.5" />
          <span>{elapsedMinutes}m</span>
        </div>
      </div>

      {/* Customer Info */}
      <div className="text-xs text-zinc-300">
        <span className="font-semibold text-white">{order.customer_name}</span>
        {order.customer_phone && (
          <span className="text-zinc-500 ml-2 font-mono">({order.customer_phone})</span>
        )}
        {order.delivery_address && (
          <a
            href={getGoogleMapsUrl(order.delivery_address, order.delivery_lat, order.delivery_lng)}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[11px] text-zinc-400 hover:text-accent truncate mt-1 flex items-center gap-1 group underline decoration-zinc-700 hover:decoration-accent transition"
            title="Tocar para ver ubicación en Google Maps"
          >
            <MapPin className="w-3 h-3 text-accent flex-shrink-0 group-hover:scale-110 transition-transform" />
            <span className="truncate">{order.delivery_address}</span>
            <ExternalLink className="w-2.5 h-2.5 flex-shrink-0 text-zinc-500 group-hover:text-accent" />
          </a>
        )}
      </div>

      {/* Order Items List */}
      <div className="divide-y divide-zinc-800/80 bg-zinc-900/60 p-2.5 rounded-xl border border-zinc-800/80">
        {order.items.map((item, idx) => (
          <div key={idx} className="py-1.5 first:pt-0 last:pb-0 text-xs">
            <div className="flex items-center gap-2 font-medium text-white">
              <span className="font-bold text-accent font-mono">{item.quantity}x</span>
              <span className="font-semibold">{item.name}</span>
            </div>
            {item.selected_modifiers && item.selected_modifiers.length > 0 && (
              <div className="text-[11px] text-zinc-400 pl-5 mt-0.5 space-y-0.5">
                {item.selected_modifiers.map((m, mIdx) => (
                  <div key={mIdx}>
                    • {m.group_name}: <span className="text-zinc-200">{m.option_name}</span>
                  </div>
                ))}
              </div>
            )}
            {item.notes && (
              <p className="text-[11px] text-amber-400 pl-5 mt-0.5 italic">
                Nota: {item.notes}
              </p>
            )}
          </div>
        ))}
      </div>

      {/* CRITICAL: Payment Method and Cash Change Due Calculation */}
      <div className="pt-1">
        {order.payment_method === 'cash' ? (
          <div className="p-2.5 bg-amber-500/10 border border-amber-500/30 rounded-xl flex items-center justify-between text-xs">
            <span className="text-amber-400 font-bold flex items-center gap-1.5">
              <Banknote className="w-4 h-4" />
              Efectivo
            </span>
            <span className="text-amber-300 font-bold font-mono">
              Paga con {formatCurrency(order.cash_amount || order.total_amount)} — Llevar vuelto:{' '}
              <span className="text-emerald-400 underline">{formatCurrency(order.change_due || 0)}</span>
            </span>
          </div>
        ) : (
          <div className="flex items-center justify-between text-xs text-zinc-400 px-1">
            <span className="flex items-center gap-1 font-medium">
              {order.payment_method === 'mercadopago' ? (
                <CreditCard className="w-3.5 h-3.5 text-sky-400" />
              ) : (
                <Building2 className="w-3.5 h-3.5 text-accent" />
              )}
              {order.payment_method === 'mercadopago' ? 'Mercado Pago' : 'Transferencia'}
            </span>
            <span className="font-mono text-zinc-200 font-semibold">
              {formatCurrency(order.total_amount)}
            </span>
          </div>
        )}
      </div>

      {/* Action Button */}
      <div className="pt-1">{actionButton}</div>
    </div>
  );
}

export default function StaffKdsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#09090B] flex items-center justify-center text-zinc-500">
          <div className="w-8 h-8 border-2 border-accent border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <StaffKdsContent />
    </Suspense>
  );
}

