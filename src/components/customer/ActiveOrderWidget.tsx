'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  Bike,
  UtensilsCrossed,
  Store,
  ChevronUp,
  ChevronDown,
  ArrowUpRight,
  X,
  CheckCircle2,
  ChefHat,
  Clock,
} from 'lucide-react';
import { Order, OrderStatus, OrderType } from '@/types/database';
import { createClient } from '@/lib/supabase/client';
import { formatOrderNumber, isValidUUID } from '@/lib/utils/format';
import { useCart } from '@/context/CartContext';
import {
  TrackedOrderSummary,
  getActiveOrders,
  updateActiveOrderStatus,
  dismissActiveOrder,
} from '@/lib/utils/activeOrders';

interface ActiveOrderWidgetProps {
  businessSlug: string;
}

interface StatusPresentation {
  shortLabel: string;
  description: string;
  stepIndex: number; // 0..3
  dotClass: string;
  barClass: string;
  badgeTextClass: string;
}

function getStatusPresentation(
  status: OrderStatus,
  orderType: OrderType,
  tableNumber: string | null
): StatusPresentation {
  const isDelivery = orderType === 'delivery';
  const isDineIn = orderType === 'dine_in';

  switch (status) {
    case 'pending':
      return {
        shortLabel: 'Pedido recibido',
        description: 'Tu orden ingresó y en instantes comienza a prepararse.',
        stepIndex: 0,
        dotClass: 'bg-zinc-400',
        barClass: 'bg-zinc-400',
        badgeTextClass: 'text-zinc-300',
      };
    case 'preparing':
      return {
        shortLabel: 'En cocina',
        description: 'Estamos preparando tu pedido en este momento.',
        stepIndex: 1,
        dotClass: 'bg-amber-400',
        barClass: 'bg-amber-400',
        badgeTextClass: 'text-amber-400',
      };
    case 'waiting_delivery':
      return {
        shortLabel: 'Listo · Esperando cadete',
        description: 'Tu pedido ya salió de cocina y está aguardando al repartidor.',
        stepIndex: 2,
        dotClass: 'bg-yellow-400',
        barClass: 'bg-yellow-400',
        badgeTextClass: 'text-yellow-400',
      };
    case 'in_transit':
      return {
        shortLabel: 'En camino',
        description: 'El repartidor ya salió hacia tu dirección.',
        stepIndex: 2,
        dotClass: 'bg-sky-400',
        barClass: 'bg-sky-400',
        badgeTextClass: 'text-sky-400',
      };
    case 'ready':
      return {
        shortLabel: isDineIn
          ? tableNumber
            ? `¡Listo! Va a Mesa ${tableNumber}`
            : '¡Listo! Te lo acercamos'
          : '¡Listo para retirar!',
        description: isDineIn
          ? 'Tu plato salió de cocina y el mozo te lo acerca en instantes.'
          : 'Ya podés acercarte por el mostrador a retirar tu pedido.',
        stepIndex: 2,
        dotClass: 'bg-emerald-400',
        barClass: 'bg-emerald-400',
        badgeTextClass: 'text-emerald-400',
      };
    case 'delivered':
      return {
        shortLabel: 'Entregado',
        description: isDelivery
          ? '¡Pedido entregado! Que lo disfrutes.'
          : '¡Buen provecho! Gracias por tu pedido.',
        stepIndex: 3,
        dotClass: 'bg-emerald-400',
        barClass: 'bg-emerald-400',
        badgeTextClass: 'text-emerald-400',
      };
    case 'cancelled':
      return {
        shortLabel: 'Cancelado',
        description: 'Este pedido fue cancelado.',
        stepIndex: 0,
        dotClass: 'bg-rose-400',
        barClass: 'bg-rose-500',
        badgeTextClass: 'text-rose-400',
      };
    default:
      return {
        shortLabel: 'En curso',
        description: 'Seguimos actualizando el estado de tu pedido.',
        stepIndex: 1,
        dotClass: 'bg-accent',
        barClass: 'bg-accent',
        badgeTextClass: 'text-accent',
      };
  }
}

export default function ActiveOrderWidget({ businessSlug }: ActiveOrderWidgetProps) {
  const { itemsCount } = useCart();
  const [trackedOrders, setTrackedOrders] = useState<TrackedOrderSummary[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [isExpanded, setIsExpanded] = useState(false);

  const loadFromStorage = useCallback(() => {
    const local = getActiveOrders(businessSlug);
    setTrackedOrders(local);
    setSelectedIndex((prev) => (prev >= local.length ? 0 : prev));
  }, [businessSlug]);

  // Initial load + listen for same-tab storage updates
  useEffect(() => {
    loadFromStorage();
    const handler = () => loadFromStorage();
    window.addEventListener('mankerz-active-orders-updated', handler);
    return () => window.removeEventListener('mankerz-active-orders-updated', handler);
  }, [loadFromStorage]);

  // Fetch latest statuses from Supabase & subscribe to Realtime updates
  useEffect(() => {
    const validIds = trackedOrders.map((o) => o.id).filter((id) => isValidUUID(id));
    if (validIds.length === 0) return;

    const supabase = createClient();

    async function syncLatest() {
      try {
        const { data } = await supabase
          .from('orders')
          .select('id, order_number, order_type, table_number, status, total_amount, created_at, updated_at')
          .in('id', validIds);

        if (data && data.length > 0) {
          setTrackedOrders((prev) =>
            prev.map((item) => {
              const fresh = data.find((d) => d.id === item.id);
              if (fresh) {
                updateActiveOrderStatus(businessSlug, fresh.id, fresh.status as OrderStatus);
                return {
                  ...item,
                  order_number: fresh.order_number ?? item.order_number,
                  order_type: (fresh.order_type as OrderType) || item.order_type,
                  table_number: fresh.table_number ?? item.table_number,
                  status: fresh.status as OrderStatus,
                  updated_at: fresh.updated_at || item.updated_at,
                };
              }
              return item;
            })
          );
        }
      } catch (err) {
        console.warn('ActiveOrderWidget sync notice:', err);
      }
    }

    syncLatest();

    const channel = supabase
      .channel(`storefront-orders-${businessSlug}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'orders' },
        (payload) => {
          const updated = payload.new as Order;
          if (!validIds.includes(updated.id)) return;
          updateActiveOrderStatus(businessSlug, updated.id, updated.status);
          setTrackedOrders((prev) =>
            prev.map((item) =>
              item.id === updated.id
                ? {
                    ...item,
                    status: updated.status,
                    updated_at: updated.updated_at || new Date().toISOString(),
                  }
                : item
            )
          );
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
    // Depend only on joined IDs string so status updates don't re-subscribe
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [businessSlug, trackedOrders.map((o) => o.id).join(',')]);

  if (trackedOrders.length === 0) return null;

  const activeOrder = trackedOrders[selectedIndex] || trackedOrders[0];
  if (!activeOrder) return null;

  const isDelivery = activeOrder.order_type === 'delivery';
  const isDineIn = activeOrder.order_type === 'dine_in';
  const isFinalState = activeOrder.status === 'delivered' || activeOrder.status === 'cancelled';

  const info = getStatusPresentation(
    activeOrder.status,
    activeOrder.order_type,
    activeOrder.table_number
  );

  const progressPercent =
    activeOrder.status === 'cancelled' ? 100 : Math.min(100, ((info.stepIndex + 1) / 4) * 100);

  const steps = [
    { label: 'Recibido' },
    { label: 'Cocina' },
    { label: isDelivery ? 'En viaje' : 'Listo' },
    { label: 'Entregado' },
  ];

  const ModalityIcon = isDelivery ? Bike : isDineIn ? UtensilsCrossed : Store;

  const handleDismiss = (e: React.MouseEvent) => {
    e.stopPropagation();
    dismissActiveOrder(businessSlug, activeOrder.id);
    setIsExpanded(false);
  };

  return (
    <div
      className={`fixed left-0 right-0 z-30 px-4 pointer-events-none transition-all duration-300 ${
        itemsCount > 0 ? 'bottom-[88px]' : 'bottom-4'
      }`}
    >
      <div className="max-w-md mx-auto pointer-events-auto">
        {/* Expanded Minimalist Card */}
        {isExpanded && (
          <div className="mb-2 bg-[#141417]/95 backdrop-blur-xl border border-zinc-800/90 rounded-2xl p-4 shadow-2xl space-y-3.5 animate-in fade-in slide-in-from-bottom-2 duration-150">
            {/* Multiple orders subtle switcher */}
            {trackedOrders.length > 1 && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {trackedOrders.map((ord, idx) => (
                  <button
                    key={ord.id}
                    type="button"
                    onClick={() => setSelectedIndex(idx)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold transition border flex-shrink-0 ${
                      idx === selectedIndex
                        ? 'bg-zinc-800 border-zinc-600 text-white'
                        : 'bg-transparent border-zinc-800/70 text-zinc-500 hover:text-zinc-300'
                    }`}
                  >
                    {formatOrderNumber(ord.order_number)}
                  </button>
                ))}
              </div>
            )}

            {/* Header */}
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                  <ModalityIcon className="w-3.5 h-3.5 text-accent flex-shrink-0" />
                  <span>
                    {isDelivery
                      ? 'Delivery'
                      : isDineIn
                      ? activeOrder.table_number
                        ? `Salón · Mesa ${activeOrder.table_number}`
                        : 'Consumo en Salón'
                      : 'Retiro en local'}
                  </span>
                  <span className="text-zinc-600">·</span>
                  <span className="font-mono text-zinc-300">
                    {formatOrderNumber(activeOrder.order_number)}
                  </span>
                </div>
                <p className="text-xs text-zinc-300 mt-1 leading-relaxed">{info.description}</p>
              </div>

              {isFinalState && (
                <button
                  type="button"
                  onClick={handleDismiss}
                  aria-label="Ocultar seguimiento"
                  title="Ocultar"
                  className="p-1 rounded-lg text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800 transition flex-shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Minimalist 4-step progress */}
            {activeOrder.status !== 'cancelled' && (
              <div className="grid grid-cols-4 gap-1.5 pt-0.5">
                {steps.map((step, idx) => {
                  const isDone = idx <= info.stepIndex;
                  const isCurrent = idx === info.stepIndex && !isFinalState;
                  return (
                    <div key={step.label} className="space-y-1">
                      <div
                        className={`h-1 rounded-full transition-all duration-300 ${
                          isDone ? info.barClass : 'bg-zinc-800'
                        } ${isCurrent ? 'opacity-100' : isDone ? 'opacity-80' : 'opacity-60'}`}
                      />
                      <span
                        className={`text-[10px] block truncate ${
                          isDone ? 'text-zinc-200 font-medium' : 'text-zinc-500'
                        }`}
                      >
                        {step.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Subtle Footer Link */}
            <div className="flex items-center justify-between pt-2 border-t border-zinc-800/70">
              <span className="text-[10px] text-zinc-500 flex items-center gap-1">
                {activeOrder.status === 'preparing' ? (
                  <ChefHat className="w-3 h-3 text-amber-400" />
                ) : activeOrder.status === 'delivered' ? (
                  <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                ) : (
                  <Clock className="w-3 h-3 text-zinc-500" />
                )}
                Actualización en vivo
              </span>

              <Link
                href={`/${businessSlug}/order/${activeOrder.id}`}
                className="text-[11px] font-semibold text-accent hover:text-accent-hover inline-flex items-center gap-1 transition"
              >
                <span>{isDelivery ? 'Ver mapa y detalle' : 'Ver detalle'}</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        )}

        {/* Collapsed Ultra-Minimalist Floating Pill */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => setIsExpanded((prev) => !prev)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setIsExpanded((prev) => !prev);
            }
          }}
          className="relative overflow-hidden bg-[#141417]/92 hover:bg-[#18181B] backdrop-blur-xl border border-zinc-800/90 hover:border-zinc-700 rounded-2xl px-3.5 py-2.5 shadow-xl cursor-pointer transition select-none"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              {/* Subtle pulsing indicator dot */}
              <span className="relative flex h-2 w-2 flex-shrink-0">
                {!isFinalState && (
                  <span
                    className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-60 ${info.dotClass}`}
                  />
                )}
                <span className={`relative inline-flex rounded-full h-2 w-2 ${info.dotClass}`} />
              </span>

              <div className="flex items-center gap-1.5 min-w-0 text-xs">
                <span className={`font-semibold truncate ${info.badgeTextClass}`}>
                  {info.shortLabel}
                </span>
                <span className="text-zinc-600 flex-shrink-0">·</span>
                <span className="text-zinc-400 font-mono text-[11px] flex-shrink-0">
                  {formatOrderNumber(activeOrder.order_number)}
                </span>
                {trackedOrders.length > 1 && (
                  <span className="px-1.5 py-0.5 rounded-md bg-zinc-800 text-[10px] text-zinc-400 font-semibold flex-shrink-0">
                    +{trackedOrders.length - 1}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1.5 flex-shrink-0">
              {isFinalState && !isExpanded && (
                <button
                  type="button"
                  onClick={handleDismiss}
                  aria-label="Cerrar aviso de pedido"
                  className="p-1 rounded-lg text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800 transition"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              <span className="text-zinc-500">
                {isExpanded ? (
                  <ChevronDown className="w-4 h-4" />
                ) : (
                  <ChevronUp className="w-4 h-4" />
                )}
              </span>
            </div>
          </div>

          {/* Ultra-thin minimalist bottom progress bar */}
          <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-zinc-800/80">
            <div
              className={`h-full transition-all duration-500 ${info.barClass}`}
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
