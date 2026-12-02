'use client';

import React, { useState, useEffect, useRef, Suspense } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  CheckCircle2,
  Clock,
  Bike,
  UtensilsCrossed,
  Store,
  ChevronLeft,
  AlertTriangle,
  Bell,
  MapPin,
  Phone,
  ExternalLink,
} from 'lucide-react';
import { Order, DeliveryRoute, OrderStatus } from '@/types/database';
import { formatCurrency, formatOrderNumber, formatDate, isValidUUID } from '@/lib/utils/format';
import { getGoogleMapsUrl } from '@/lib/utils/geo';
import { saveActiveOrder } from '@/lib/utils/activeOrders';
import dynamic from 'next/dynamic';
import { MOCK_ORDERS, MOCK_BRANCHES } from '@/lib/mockData';
import { createClient } from '@/lib/supabase/client';

const DeliveryTrackingMap = dynamic(
  () => import('@/components/map/DeliveryTrackingMap'),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-72 md:h-96 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-500 animate-pulse text-sm">
        Cargando mapa en tiempo real...
      </div>
    ),
  }
);

function OrderTrackingContent() {
  const routeParams = useParams();
  const negocio = (routeParams?.negocio as string) || 'mankerz-burger';
  const id = (routeParams?.id as string) || '';

  const [order, setOrder] = useState<Order | null>(null);
  const [deliveryRoute, setDeliveryRoute] = useState<DeliveryRoute | null>(null);
  const [loading, setLoading] = useState(true);
  const [notificationPermission, setNotificationPermission] = useState<string>('default');
  const [showAlertDirectToHome, setShowAlertDirectToHome] = useState(false);

  const previousStopIndexRef = useRef<number | null>(null);

  // Ask for Web Notification permission
  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setNotificationPermission(Notification.permission);
    }
  }, []);

  const requestNotificationPermission = async () => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      const perm = await Notification.requestPermission();
      setNotificationPermission(perm);
      if (perm === 'granted') {
        new Notification('Mankerz Eats', {
          body: '¡Notificaciones activadas! Te avisaremos cuando tu pedido vaya directo a tu casa.',
          icon: '/favicon.ico',
        });
      }
    }
  };

  // Initial fetch & Realtime subscription
  useEffect(() => {
    let channel: any = null;

    async function fetchOrder() {
      try {
        const supabase = createClient();

        // 1. Fetch Order from Supabase if valid UUID
        let fetchedFromDb = false;
        if (isValidUUID(id)) {
          const { data: orderData } = await supabase
            .from('orders')
            .select('*, branch:branches(*), business:businesses(*)')
            .eq('id', id)
            .single();

          if (orderData) {
            fetchedFromDb = true;
            setOrder(orderData);
            if (orderData.route_id && isValidUUID(orderData.route_id)) {
              const { data: routeData } = await supabase
                .from('delivery_routes')
                .select('*')
                .eq('id', orderData.route_id)
                .single();
              if (routeData) setDeliveryRoute(routeData);
            }
          }
        }

        if (!fetchedFromDb) {
          // Check local demo orders
          const demoOrders = JSON.parse(localStorage.getItem('mankerz_demo_orders') || '[]');
          const localOrder = demoOrders.find((o: any) => o.id === id);
          if (localOrder) {
            setOrder({
              ...localOrder,
              branch: MOCK_BRANCHES[0],
            });
          } else {
            // Fallback to mock order
            const fallback = MOCK_ORDERS.find((o) => o.id === id) || MOCK_ORDERS[0];
            setOrder({
              ...fallback,
              branch: MOCK_BRANCHES[0],
            });
          }
        }

        // 2. Realtime listener for Order changes
        if (isValidUUID(id)) {
          channel = supabase
            .channel(`order-tracking-${id}`)
            .on(
              'postgres_changes',
              { event: 'UPDATE', schema: 'public', table: 'orders', filter: `id=eq.${id}` },
              (payload) => {
                setOrder((prev) => (prev ? { ...prev, ...(payload.new as Order) } : null));
              }
            )
            .subscribe();
        }
      } catch (err) {
        console.warn('Realtime subscription notice, using fallback:', err);
        const fallback = MOCK_ORDERS.find((o) => o.id === id) || MOCK_ORDERS[0];
        setOrder({ ...fallback, branch: MOCK_BRANCHES[0] });
      } finally {
        setLoading(false);
      }
    }

    fetchOrder();

    return () => {
      if (channel) {
        const supabase = createClient();
        supabase.removeChannel(channel);
      }
    };
  }, [id]);

  // Keep storefront minimalist widget synced with this order's latest state
  useEffect(() => {
    if (!order?.id || !negocio) return;
    saveActiveOrder(negocio, {
      id: order.id,
      order_number: order.order_number,
      order_type: order.order_type,
      table_number: order.table_number || null,
      status: order.status,
      total_amount: order.total_amount,
      created_at: order.created_at,
      updated_at: order.updated_at || new Date().toISOString(),
    });
  }, [negocio, order]);

  // Realtime subscription for Delivery Route changes
  useEffect(() => {
    if (!order?.route_id) return;

    const supabase = createClient();
    const routeChannel = supabase
      .channel(`route-tracking-${order.route_id}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'delivery_routes',
          filter: `id=eq.${order.route_id}`,
        },
        (payload) => {
          const updatedRoute = payload.new as DeliveryRoute;
          setDeliveryRoute(updatedRoute);

          // Check if courier just finished previous stop and now is heading to this customer
          if (
            order.stop_order !== null &&
            previousStopIndexRef.current !== null &&
            previousStopIndexRef.current < order.stop_order &&
            updatedRoute.current_stop_index === order.stop_order
          ) {
            // Trigger visual alert
            setShowAlertDirectToHome(true);

            // Trigger browser notification
            if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
              new Notification('¡Tu delivery va directo a tu casa!', {
                body: 'El repartidor terminó la entrega anterior y está en camino hacia tu dirección.',
                icon: '/favicon.ico',
              });
            }
          }

          previousStopIndexRef.current = updatedRoute.current_stop_index;
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(routeChannel);
    };
  }, [order?.route_id, order?.stop_order]);

  // Demo status simulation helper for testing
  const simulateStatus = (nextStatus: OrderStatus, stopOrder = 1, currentStopIdx = 0) => {
    setOrder((prev) => {
      if (!prev) return null;
      return {
        ...prev,
        status: nextStatus,
        stop_order: stopOrder,
      };
    });

    if (nextStatus === 'in_transit') {
      setDeliveryRoute({
        id: 'route-demo',
        branch_id: order?.branch_id || MOCK_BRANCHES[0].id,
        driver_id: 'drv-1',
        status: 'active',
        ordered_order_ids: [order?.id || ''],
        route_geometry: null,
        current_stop_index: currentStopIdx,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });

      if (currentStopIdx === stopOrder) {
        setShowAlertDirectToHome(true);
      }
    }
  };

  if (loading || !order) {
    return (
      <div className="min-h-screen bg-[#09090B] flex items-center justify-center text-zinc-400">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-2 border-accent border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm">Cargando estado del pedido...</p>
        </div>
      </div>
    );
  }

  const isDineIn = order.order_type === 'dine_in';
  const isTakeaway = order.order_type === 'takeaway';
  const isDelivery = order.order_type === 'delivery';

  // Multi-stop logic
  const isOrderInTransit = order.status === 'in_transit';
  const hasPriorStops = Boolean(
    isOrderInTransit &&
      deliveryRoute &&
      typeof order.stop_order === 'number' &&
      order.stop_order > deliveryRoute.current_stop_index
  );

  const isDirectlyNext = Boolean(
    isOrderInTransit &&
      deliveryRoute &&
      typeof order.stop_order === 'number' &&
      order.stop_order === deliveryRoute.current_stop_index
  );

  // Status mapping
  const getStatusBadge = () => {
    switch (order.status) {
      case 'pending':
        return { label: 'Recibido', color: 'bg-zinc-800 text-zinc-300 border-zinc-700' };
      case 'preparing':
        return { label: 'En Preparación', color: 'bg-amber-500/10 text-amber-400 border-amber-500/30' };
      case 'waiting_delivery':
        return { label: 'Esperando Delivery', color: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/30' };
      case 'ready':
        return {
          label: isDineIn ? '¡Listo! Te lo llevamos a la mesa' : '¡Listo para retirar!',
          color: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
        };
      case 'in_transit':
        return { label: 'En Viaje', color: 'bg-sky-500/10 text-sky-400 border-sky-500/30' };
      case 'delivered':
        return { label: 'Entregado', color: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40' };
      case 'cancelled':
        return { label: 'Cancelado', color: 'bg-red-500/10 text-red-400 border-red-500/30' };
      default:
        return { label: order.status, color: 'bg-zinc-800 text-zinc-400 border-zinc-700' };
    }
  };

  const statusBadge = getStatusBadge();

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100 pb-20">
      {/* Top Header */}
      <header className="sticky top-0 z-30 bg-[#09090B]/90 backdrop-blur-md border-b border-zinc-800/80 px-4 py-3.5">
        <div className="max-w-2xl mx-auto flex items-center justify-between">
          <Link
            href={`/${negocio}`}
            className="flex items-center gap-1.5 text-xs font-semibold text-zinc-400 hover:text-white transition"
          >
            <ChevronLeft className="w-4 h-4" />
            Volver a la tienda
          </Link>
          <div className="text-right">
            <span className="text-[11px] text-zinc-500 uppercase tracking-wider block">Pedido</span>
            <span className="text-sm font-extrabold text-accent font-mono">
              {formatOrderNumber(order.order_number)}
            </span>
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 pt-6 space-y-6">
        {/* Status Card Header */}
        <div className="bg-[#18181B] border border-zinc-800 rounded-3xl p-6 shadow-xl relative overflow-hidden">
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${statusBadge.color}`}
              >
                <span className="w-2 h-2 rounded-full bg-current animate-pulse" />
                {statusBadge.label}
              </span>
              <h1 className="text-2xl font-black text-white mt-3 tracking-tight">
                {order.status === 'delivered'
                  ? '¡Buen provecho! Pedido entregado'
                  : order.status === 'cancelled'
                  ? 'Este pedido fue cancelado'
                  : order.status === 'in_transit'
                  ? '¡Tu pedido está en camino!'
                  : order.status === 'waiting_delivery'
                  ? '¡Listo en cocina! Esperando repartidor'
                  : order.status === 'ready'
                  ? isDineIn
                    ? '¡Listo! Te lo acercamos a tu mesa'
                    : '¡Tu pedido ya está listo para retirar!'
                  : order.status === 'preparing'
                  ? 'Estamos preparando tu comida'
                  : '¡Pedido recibido! En breve entra a cocina'}
              </h1>
            </div>

            {/* Notification Permission Prompt if Delivery */}
            {isDelivery && notificationPermission !== 'granted' && (
              <button
                onClick={requestNotificationPermission}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 rounded-xl text-xs text-zinc-300 transition border border-zinc-700/60"
                title="Activar avisos cuando el repartidor esté llegando"
              >
                <Bell className="w-3.5 h-3.5 text-accent" />
                <span>Avisarme</span>
              </button>
            )}
          </div>

          {/* Stepper Progress Bar */}
          <div className="grid grid-cols-4 gap-2 pt-2">
            {[
              { id: 'pending', label: 'Recibido' },
              { id: 'preparing', label: 'Cocina' },
              { id: isDelivery ? 'in_transit' : 'ready', label: isDelivery ? 'En viaje' : 'Listo' },
              { id: 'delivered', label: 'Entregado' },
            ].map((step, idx) => {
              const orderStatusOrder = ['pending', 'preparing', 'waiting_delivery', 'in_transit', 'ready', 'delivered'];
              const currentStepIdx = orderStatusOrder.indexOf(order.status);
              const thisStepIdx = orderStatusOrder.indexOf(step.id);
              const isDone = currentStepIdx >= thisStepIdx;

              return (
                <div key={step.id} className="space-y-1.5">
                  <div
                    className={`h-2 rounded-full transition-all duration-300 ${
                      isDone ? 'bg-accent shadow-sm shadow-accent/40' : 'bg-zinc-800'
                    }`}
                  />
                  <span
                    className={`text-[11px] block font-medium truncate ${
                      isDone ? 'text-zinc-200' : 'text-zinc-500'
                    }`}
                  >
                    {step.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* CRITICAL MULTI-STOP ALERT BANNER */}
        {hasPriorStops && (
          <div className="p-4 bg-amber-950/60 border border-amber-500/40 rounded-3xl flex items-start gap-3 shadow-lg animate-in fade-in">
            <div className="p-2 bg-amber-500/20 text-amber-400 rounded-2xl flex-shrink-0">
              <Clock className="w-5 h-5 animate-spin" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-amber-300">
                Tu delivery está en viaje, pero está haciendo otras entregas
              </h3>
              <p className="text-xs text-amber-200/80 mt-0.5 leading-relaxed">
                El repartidor tiene pedidos programados en la misma ruta antes de tu parada. Te notificaremos en el instante exacto en que complete la entrega anterior y vaya directo hacia tu casa.
              </p>
            </div>
          </div>
        )}

        {/* CRITICAL NEXT-STOP ALERT BANNER */}
        {(isDirectlyNext || showAlertDirectToHome) && order.status === 'in_transit' && (
          <div className="p-4 bg-emerald-950/80 border border-emerald-500/50 rounded-3xl flex items-start gap-3 shadow-xl animate-bounce">
            <div className="p-2 bg-emerald-500/20 text-emerald-400 rounded-2xl flex-shrink-0">
              <Bike className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-black text-emerald-300">
                ¡Tu delivery terminó la entrega anterior y ya va directo a tu casa!
              </h3>
              <p className="text-xs text-emerald-200/80 mt-0.5">
                Sos la próxima parada. Por favor estate atento a la puerta o al timbre.
              </p>
            </div>
          </div>
        )}

        {/* Dine-In or Takeaway Screen (NO MAP) */}
        {(isDineIn || isTakeaway) && (
          <div className="bg-[#18181B] border border-zinc-800 rounded-3xl p-8 text-center space-y-4 shadow-xl">
            <div className="w-20 h-20 rounded-3xl bg-zinc-900 border border-zinc-700 mx-auto flex items-center justify-center text-accent text-3xl shadow-inner">
              {isDineIn ? <UtensilsCrossed className="w-10 h-10" /> : <Store className="w-10 h-10" />}
            </div>

            <div>
              <h2 className="text-xl font-bold text-white">
                {isDineIn
                  ? order.table_number
                    ? `Mesa Asignada: #${order.table_number}`
                    : 'Consumo en Salón'
                  : 'Retiro en Mostrador'}
              </h2>
              <div className="text-xs text-zinc-400 max-w-sm mx-auto mt-1">
                {isDineIn ? (
                  <p>
                    No necesitás moverte de tu mesa. El personal te acercará tu pedido apenas salga de cocina caliente.
                  </p>
                ) : (
                  <p>
                    Podés acercarte a retirar por{' '}
                    {order.branch?.address ? (
                      <a
                        href={getGoogleMapsUrl(order.branch.address, order.branch.lat, order.branch.lng)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-accent underline font-semibold hover:text-accent-hover inline-flex items-center gap-1"
                        title="Tocar para abrir la ubicación en Google Maps"
                      >
                        <span>{order.branch.address}</span>
                        <ExternalLink className="w-3 h-3 inline" />
                      </a>
                    ) : (
                      'el local'
                    )}{' '}
                    presentando el número {formatOrderNumber(order.order_number)}.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Delivery Screen with Dark Leaflet Map */}
        {isDelivery && (
          <div className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-sm font-bold text-zinc-300 uppercase tracking-wider flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-accent" />
                Mapa de Seguimiento en Vivo
              </h2>
              <span className="text-xs text-zinc-500">CartoDB Dark Matter</span>
            </div>

            <DeliveryTrackingMap
              branchLat={order.branch?.lat || MOCK_BRANCHES[0].lat}
              branchLng={order.branch?.lng || MOCK_BRANCHES[0].lng}
              branchName={order.branch?.name || 'Local'}
              customerLat={order.delivery_lat || -34.5862}
              customerLng={order.delivery_lng || -58.4195}
              customerAddress={order.delivery_address || 'Dirección de entrega'}
              isNextStop={isDirectlyNext}
              routeGeometry={deliveryRoute?.route_geometry}
            />
          </div>
        )}

        {/* Order Details Summary */}
        <div className="bg-[#18181B] border border-zinc-800 rounded-3xl p-6 space-y-4 shadow-xl">
          <h3 className="text-sm font-bold text-white uppercase tracking-wider border-b border-zinc-800 pb-3">
            Detalle del Pedido
          </h3>

          <div className="divide-y divide-zinc-800/80">
            {order.items.map((item, idx) => (
              <div key={idx} className="py-3 flex items-start justify-between text-sm">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-accent font-mono">{item.quantity}x</span>
                    <span className="font-semibold text-zinc-100">{item.name}</span>
                  </div>
                  {item.selected_modifiers && item.selected_modifiers.length > 0 && (
                    <div className="text-xs text-zinc-400 pl-6 mt-0.5 space-y-0.5">
                      {item.selected_modifiers.map((m, mIdx) => (
                        <div key={mIdx}>
                          • {m.group_name}: <span className="text-zinc-300">{m.option_name}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  {item.notes && (
                    <p className="text-xs text-amber-400/90 pl-6 mt-1 italic">
                      Nota: {item.notes}
                    </p>
                  )}
                </div>
                <span className="font-mono font-bold text-zinc-200">
                  {formatCurrency(item.subtotal)}
                </span>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-zinc-800 space-y-2 text-xs text-zinc-400">
            {order.delivery_address && (
              <div className="flex justify-between items-center py-1">
                <span>Dirección de entrega:</span>
                <a
                  href={getGoogleMapsUrl(order.delivery_address, order.delivery_lat, order.delivery_lng)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-accent underline font-semibold hover:text-accent-hover inline-flex items-center gap-1 max-w-[240px] truncate"
                  title="Tocar para abrir en Google Maps"
                >
                  <MapPin className="w-3.5 h-3.5 text-accent flex-shrink-0" />
                  <span className="truncate">{order.delivery_address}</span>
                  <ExternalLink className="w-3 h-3 flex-shrink-0" />
                </a>
              </div>
            )}
            <div className="flex justify-between">
              <span>Método de pago:</span>
              <span className="text-zinc-200 uppercase font-semibold">{order.payment_method}</span>
            </div>
            {order.payment_method === 'cash' && (
              <>
                <div className="flex justify-between">
                  <span>Abona con:</span>
                  <span className="text-zinc-200 font-mono">
                    {formatCurrency(order.cash_amount || order.total_amount)}
                  </span>
                </div>
                <div className="flex justify-between text-emerald-400 font-medium">
                  <span>Vuelto a entregar:</span>
                  <span className="font-mono font-bold">{formatCurrency(order.change_due || 0)}</span>
                </div>
              </>
            )}
            <div className="flex justify-between text-base font-bold text-white pt-2 border-t border-zinc-800/60">
              <span>Total abonado:</span>
              <span className="text-accent font-mono">{formatCurrency(order.total_amount)}</span>
            </div>
          </div>
        </div>

        {/* Simulation Bar for Testing / MVP Demonstration */}
        <div className="bg-zinc-950/80 border border-zinc-800 rounded-3xl p-4 text-xs space-y-2.5">
          <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider block">
            Simulador de Estados (MVP Demo Testing)
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button
              onClick={() => simulateStatus('preparing')}
              className="p-2 bg-zinc-900 hover:bg-zinc-800 rounded-xl border border-zinc-800 text-zinc-300 transition"
            >
              1. En Cocina
            </button>
            <button
              onClick={() => simulateStatus('waiting_delivery')}
              className="p-2 bg-zinc-900 hover:bg-zinc-800 rounded-xl border border-zinc-800 text-zinc-300 transition"
            >
              2. Espera Delivery
            </button>
            <button
              onClick={() => simulateStatus('in_transit', 2, 0)}
              className="p-2 bg-zinc-900 hover:bg-zinc-800 rounded-xl border border-zinc-800 text-amber-400 transition"
            >
              3. Paradas Previas
            </button>
            <button
              onClick={() => simulateStatus('in_transit', 2, 2)}
              className="p-2 bg-zinc-900 hover:bg-zinc-800 rounded-xl border border-zinc-800 text-emerald-400 transition"
            >
              4. Directo a Casa!
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}

export default function OrderTrackingPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#09090B] flex items-center justify-center text-zinc-500">
          <div className="w-8 h-8 border-2 border-accent border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <OrderTrackingContent />
    </Suspense>
  );
}

