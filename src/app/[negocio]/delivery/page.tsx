'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import {
  Bike,
  Sparkles,
  Navigation,
  CheckCircle,
  AlertTriangle,
  ExternalLink,
  MapPin,
  Clock,
  Phone,
  Banknote,
  RefreshCw,
  ChevronRight,
  ChevronLeft,
  Building2,
  Compass,
} from 'lucide-react';
import { Order, DeliveryRoute, Branch } from '@/types/database';
import { formatCurrency, formatOrderNumber, generateUUID, isValidUUID } from '@/lib/utils/format';
import { MOCK_ORDERS, MOCK_BRANCHES, getBusinessData, isDemoSlug, getDeletedBranchIds } from '@/lib/mockData';
import { createClient } from '@/lib/supabase/client';
import dynamic from 'next/dynamic';
import { getGoogleMapsUrl } from '@/lib/utils/geo';
import LogoutButton from '@/components/auth/LogoutButton';

interface ReturnTripState {
  isReturning: boolean;
  lastOrder: Order;
  originLat: number;
  originLng: number;
  destLat: number;
  destLng: number;
  distanceKm?: string;
  durationMin?: number;
  returnGeometry?: any;
}

const DeliveryTrackingMap = dynamic(
  () => import('@/components/map/DeliveryTrackingMap'),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-72 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-500 animate-pulse text-xs">
        Cargando mapa de ruta...
      </div>
    ),
  }
);

function DeliveryContent() {
  const routeParams = useParams();
  const searchParams = useSearchParams();
  const branchParam = searchParams?.get('branch');
  const negocio = (routeParams?.negocio as string) || 'mankerz-burger';
  const tenantData = getBusinessData(negocio);

  const [branches, setBranches] = useState<Branch[]>(tenantData.branches);
  const [branch, setBranch] = useState<Branch>(tenantData.branches[0]);
  const [waitingOrders, setWaitingOrders] = useState<Order[]>(tenantData.orders);
  const [activeRoute, setActiveRoute] = useState<DeliveryRoute | null>(null);
  const [activeRouteOrders, setActiveRouteOrders] = useState<Order[]>([]);
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [aiOptimizedBadge, setAiOptimizedBadge] = useState<boolean | null>(null);
  const [returnTrip, setReturnTrip] = useState<ReturnTripState | null>(null);

  // Issue modal state
  const [issueModalOrder, setIssueModalOrder] = useState<Order | null>(null);
  const [issueNote, setIssueNote] = useState('');

  // Initial load
  useEffect(() => {
    async function loadData() {
      try {
        const supabase = createClient();
        const { data: biz } = await supabase
          .from('businesses')
          .select('id')
          .eq('slug', negocio)
          .single();

        const deletedBranchIds = getDeletedBranchIds(biz?.id, negocio);

        if (biz) {
          const { data: dbBranches } = await supabase
            .from('branches')
            .select('*')
            .eq('business_id', biz.id)
            .order('name', { ascending: true });

          const loadedBranches = (dbBranches || []).filter((b) => !deletedBranchIds.includes(b.id));

          if (loadedBranches.length > 0) {
            setBranches(loadedBranches);
            const foundBranch = branchParam
              ? loadedBranches.find((b) => b.id === branchParam) || loadedBranches[0]
              : loadedBranches[0];
            setBranch(foundBranch);
          } else {
            setBranches([]);
          }

          // Waiting orders for delivery
          const { data: ordersData } = await supabase
            .from('orders')
            .select('*')
            .eq('business_id', biz.id)
            .eq('order_type', 'delivery')
            .eq('status', 'waiting_delivery')
            .order('created_at', { ascending: true });

          const filteredOrders = (ordersData || []).filter((o) => !deletedBranchIds.includes(o.branch_id));

          if (filteredOrders.length > 0) {
            setWaitingOrders(filteredOrders);
            setSelectedOrderIds(filteredOrders.map((o) => o.id));
          } else if (isDemoSlug(negocio)) {
            // Fallback mock waiting orders for demo stores only
            const mockWait = MOCK_ORDERS.filter(
              (o) => o.order_type === 'delivery' && o.status === 'waiting_delivery' && !deletedBranchIds.includes(o.branch_id)
            );
            setWaitingOrders(mockWait);
            setSelectedOrderIds(mockWait.map((o) => o.id));
          } else {
            setWaitingOrders([]);
            setSelectedOrderIds([]);
          }
        }
      } catch (err) {
        console.warn('Delivery page using mock data:', err);
        const deletedBranchIds = getDeletedBranchIds(undefined, negocio);
        if (isDemoSlug(negocio)) {
          const mockWait = MOCK_ORDERS.filter(
            (o) => o.order_type === 'delivery' && o.status === 'waiting_delivery' && !deletedBranchIds.includes(o.branch_id)
          );
          setWaitingOrders(mockWait);
          setSelectedOrderIds(mockWait.map((o) => o.id));
        } else {
          setWaitingOrders([]);
          setSelectedOrderIds([]);
        }
      }

      // Check local storage for return trip
      if (typeof window !== 'undefined') {
        const savedReturn = localStorage.getItem(`mankerz_return_trip_${negocio}`);
        if (savedReturn) {
          try {
            const parsed = JSON.parse(savedReturn);
            if (parsed && parsed.lastOrder) {
              setReturnTrip(parsed);
            }
          } catch (e) {}
        }
      }
    }

    loadData();
  }, [negocio, branchParam]);

  // Toggle order selection for the route
  const toggleSelectOrder = (id: string) => {
    if (selectedOrderIds.includes(id)) {
      setSelectedOrderIds(selectedOrderIds.filter((item) => item !== id));
    } else {
      setSelectedOrderIds([...selectedOrderIds, id]);
    }
  };

  // Optimize route via API (OSRM + OpenAI)
  const handleOptimizeRoute = async () => {
    const ordersToDispatch = waitingOrders.filter((o) => selectedOrderIds.includes(o.id));
    if (ordersToDispatch.length === 0) return;

    setIsOptimizing(true);
    setAiOptimizedBadge(null);

    try {
      const payload = {
        branch_lat: branch.lat,
        branch_lng: branch.lng,
        branch_name: branch.name,
        orders: ordersToDispatch.map((o) => ({
          id: o.id,
          order_number: o.order_number,
          customer_name: o.customer_name,
          delivery_address: o.delivery_address,
          delivery_lat: o.delivery_lat || branch.lat - 0.005,
          delivery_lng: o.delivery_lng || branch.lng + 0.005,
          created_at: o.created_at,
          total_amount: o.total_amount,
        })),
      };

      const res = await fetch('/api/optimize-route', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        throw new Error('Error al calcular la ruta en el servidor');
      }

      const result = await res.json();
      const orderedIds: string[] = result.ordered_order_ids;
      setAiOptimizedBadge(result.ai_optimized);

      // Create route record in Supabase (or local fallback)
      const newRoute: DeliveryRoute = {
        id: generateUUID(),
        branch_id: branch.id,
        driver_id: 'current-driver',
        status: 'active',
        ordered_order_ids: orderedIds,
        route_geometry: result.route_geometry,
        current_stop_index: 0,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      try {
        const supabase = createClient();
        if (isValidUUID(branch.id)) {
          const { data: dbRoute } = await supabase
            .from('delivery_routes')
            .insert({
              branch_id: branch.id,
              ordered_order_ids: orderedIds,
              route_geometry: result.route_geometry,
              current_stop_index: 0,
              status: 'active',
            })
            .select()
            .single();

          if (dbRoute) {
            newRoute.id = dbRoute.id;
          }
        }

        // Update all dispatched orders to in_transit with their stop_order
        for (let i = 0; i < orderedIds.length; i++) {
          const ordId = orderedIds[i];
          if (isValidUUID(ordId) && isValidUUID(newRoute.id)) {
            await supabase
              .from('orders')
              .update({
                status: 'in_transit',
                route_id: newRoute.id,
                stop_order: i,
                updated_at: new Date().toISOString(),
              })
              .eq('id', ordId);
          }
        }
      } catch (sbErr) {
        console.warn('Supabase route persistence notice:', sbErr);
      }

      // Reorder orders according to optimization
      const sortedOrders = orderedIds.map((id, index) => {
        const found = ordersToDispatch.find((o) => o.id === id)!;
        return {
          ...found,
          status: 'in_transit' as const,
          route_id: newRoute.id,
          stop_order: index,
        };
      });

      setActiveRoute(newRoute);
      setActiveRouteOrders(sortedOrders);
      // Remove dispatched from waiting
      setWaitingOrders((prev) => prev.filter((o) => !selectedOrderIds.includes(o.id)));
    } catch (err) {
      console.error('Failed to optimize route:', err);
    } finally {
      setIsOptimizing(false);
    }
  };

  // Fetch return route geometry and metrics back to the branch via OSRM
  const fetchReturnRoute = async (lastOrder: Order, currentBranch: Branch) => {
    const originLat = lastOrder.delivery_lat || currentBranch.lat - 0.005;
    const originLng = lastOrder.delivery_lng || currentBranch.lng + 0.005;
    const destLat = currentBranch.lat;
    const destLng = currentBranch.lng;

    const initialReturn: ReturnTripState = {
      isReturning: true,
      lastOrder,
      originLat,
      originLng,
      destLat,
      destLng,
      distanceKm: undefined,
      durationMin: undefined,
      returnGeometry: null,
    };

    setReturnTrip(initialReturn);
    if (typeof window !== 'undefined') {
      localStorage.setItem(`mankerz_return_trip_${negocio}`, JSON.stringify(initialReturn));
    }

    try {
      const url = `https://router.project-osrm.org/route/v1/driving/${originLng},${originLat};${destLng},${destLat}?overview=full&geometries=geojson`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        if (data.routes && data.routes.length > 0) {
          const route = data.routes[0];
          const distKm = (route.distance / 1000).toFixed(1);
          const durMin = Math.max(1, Math.round(route.duration / 60));
          const updatedReturn: ReturnTripState = {
            ...initialReturn,
            distanceKm: distKm,
            durationMin: durMin,
            returnGeometry: route.geometry,
          };
          setReturnTrip(updatedReturn);
          if (typeof window !== 'undefined') {
            localStorage.setItem(`mankerz_return_trip_${negocio}`, JSON.stringify(updatedReturn));
          }
        }
      }
    } catch (err) {
      console.warn('OSRM return route fetch error:', err);
    }
  };

  // Mark Stop as Delivered
  const handleMarkDelivered = async (order: Order) => {
    if (!activeRoute) return;

    const nextStopIndex = activeRoute.current_stop_index + 1;
    const isCompleted = nextStopIndex >= activeRouteOrders.length;

    // Update active route state
    setActiveRoute({
      ...activeRoute,
      current_stop_index: nextStopIndex,
      status: isCompleted ? 'completed' : 'active',
    });

    // Update order state
    setActiveRouteOrders((prev) =>
      prev.map((o) => (o.id === order.id ? { ...o, status: 'delivered' } : o))
    );

    // If this was the last stop, automatically transition to Return Route back to the branch!
    if (isCompleted) {
      fetchReturnRoute(order, branch);
    }

    // Sync to Supabase
    try {
      const supabase = createClient();
      if (isValidUUID(order.id)) {
        await supabase
          .from('orders')
          .update({ status: 'delivered', updated_at: new Date().toISOString() })
          .eq('id', order.id);
      }

      if (isValidUUID(activeRoute.id)) {
        await supabase
          .from('delivery_routes')
          .update({
            current_stop_index: nextStopIndex,
            status: isCompleted ? 'completed' : 'active',
            updated_at: new Date().toISOString(),
          })
          .eq('id', activeRoute.id);
      }
    } catch (err) {
      console.warn('Realtime sync delivered notice:', err);
    }
  };

  const handleCompleteReturn = () => {
    setReturnTrip(null);
    setActiveRoute(null);
    setActiveRouteOrders([]);
    if (typeof window !== 'undefined') {
      localStorage.removeItem(`mankerz_return_trip_${negocio}`);
    }
  };

  // Save Delivery Issue / Note
  const handleSaveIssue = async () => {
    if (!issueModalOrder || !issueNote.trim()) return;

    setActiveRouteOrders((prev) =>
      prev.map((o) =>
        o.id === issueModalOrder.id ? { ...o, delivery_notes: issueNote.trim() } : o
      )
    );

    try {
      if (isValidUUID(issueModalOrder.id)) {
        const supabase = createClient();
        await supabase
          .from('orders')
          .update({ delivery_notes: issueNote.trim() })
          .eq('id', issueModalOrder.id);
      }
    } catch (err) {
      console.warn('Issue note sync notice:', err);
    }

    setIssueModalOrder(null);
    setIssueNote('');
  };

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100 pb-20">
      {/* Mobile-first Header */}
      <header className="sticky top-0 z-30 bg-[#18181B] border-b border-zinc-800 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-xl bg-accent text-black font-extrabold flex items-center justify-center text-sm shadow-md shadow-accent/20">
            <Bike className="w-4 h-4" />
          </span>
          <div>
            <h1 className="font-bold text-white text-sm">Vista Repartidor</h1>
            <span className="text-[11px] text-zinc-400 block">{branch.name}</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href={`/${negocio}/staff`}
            className="text-xs text-zinc-400 hover:text-white px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 transition"
          >
            KDS Cocina
          </Link>
          <LogoutButton />
        </div>
      </header>

      <main className="max-w-md mx-auto p-4 space-y-5">
        {/* Case 1: Return Trip to Branch (Triggered automatically when last delivery is completed) */}
        {returnTrip ? (
          <div className="space-y-4 animate-fade-in">
            {/* Header: All Deliveries Completed & Returning to Branch */}
            <div className="bg-[#18181B] border border-emerald-500/30 rounded-3xl p-5 shadow-2xl space-y-3 relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                  <CheckCircle className="w-3.5 h-3.5" />
                  ¡Entregas Finalizadas!
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-accent/20 text-accent border border-accent/40">
                  <Compass className="w-3 h-3 animate-spin" /> Regreso a Sucursal
                </span>
              </div>

              <div>
                <h2 className="text-lg font-black text-white tracking-tight">
                  Regreso al Local: {branch.name}
                </h2>
                <p className="text-xs text-zinc-400 mt-1 flex items-start gap-1">
                  <MapPin className="w-3.5 h-3.5 text-accent flex-shrink-0 mt-0.5" />
                  <span>{branch.address}</span>
                </p>
              </div>

              {/* Stats Grid: Distance and Estimated Return Time */}
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-zinc-800">
                <div className="p-3 bg-zinc-900 border border-zinc-800/80 rounded-2xl text-center">
                  <span className="text-[10px] text-zinc-500 uppercase font-semibold block">
                    Distancia al Local
                  </span>
                  <span className="text-base font-black text-white font-mono">
                    {returnTrip.distanceKm ? `${returnTrip.distanceKm} km` : 'Calculando...'}
                  </span>
                </div>
                <div className="p-3 bg-zinc-900 border border-zinc-800/80 rounded-2xl text-center">
                  <span className="text-[10px] text-zinc-500 uppercase font-semibold block">
                    Tiempo Estimado
                  </span>
                  <span className="text-base font-black text-accent font-mono">
                    {returnTrip.durationMin ? `~${returnTrip.durationMin} min` : 'Calculando...'}
                  </span>
                </div>
              </div>

              <div className="text-[11px] text-zinc-400 bg-zinc-900/60 p-2.5 rounded-xl border border-zinc-800 flex items-center justify-between">
                <span>Último cliente entregado:</span>
                <span className="font-semibold text-zinc-200 truncate max-w-[180px]">
                  {returnTrip.lastOrder.customer_name}
                </span>
              </div>
            </div>

            {/* Live Return Map */}
            <div className="space-y-2">
              <span className="text-xs font-bold text-zinc-300 uppercase tracking-wider block px-1">
                Ruta de Retorno en Tiempo Real
              </span>
              <DeliveryTrackingMap
                branchLat={branch.lat}
                branchLng={branch.lng}
                branchName={`Base: ${branch.name}`}
                customerLat={returnTrip.originLat}
                customerLng={returnTrip.originLng}
                customerAddress={`Última entrega: ${returnTrip.lastOrder.delivery_address || 'Punto de entrega'}`}
                isNextStop={true}
                routeGeometry={returnTrip.returnGeometry}
              />
            </div>

            {/* Action Buttons */}
            <div className="space-y-2.5 pt-2">
              <a
                href={`https://www.google.com/maps/dir/?api=1&origin=${returnTrip.originLat},${returnTrip.originLng}&destination=${returnTrip.destLat},${returnTrip.destLng}`}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-3.5 px-4 bg-sky-500 hover:bg-sky-400 text-black font-extrabold text-sm rounded-2xl transition flex items-center justify-center gap-2 shadow-lg shadow-sky-500/20"
              >
                <Navigation className="w-4 h-4" />
                <span>Navegar al Local en Google Maps</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>

              <button
                onClick={handleCompleteReturn}
                className="w-full py-3.5 px-4 bg-accent hover:bg-accent-hover text-black font-extrabold text-sm rounded-2xl transition flex items-center justify-center gap-2 shadow-lg shadow-accent/20"
              >
                <CheckCircle className="w-4 h-4" />
                <span>Llegué al Local (Cargar Nuevos Pedidos)</span>
              </button>
            </div>
          </div>
        ) : activeRoute && activeRoute.status === 'active' ? (
          <div className="space-y-4">
            {/* Route Status Header */}
            <div className="bg-[#18181B] border border-zinc-800 rounded-3xl p-5 shadow-xl space-y-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-sky-500/10 text-sky-400 border border-sky-500/30">
                  <span className="w-2 h-2 rounded-full bg-sky-400 animate-pulse" />
                  Ruta Activa en Curso
                </span>

                {aiOptimizedBadge && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-accent/20 text-accent border border-accent/40">
                    <Sparkles className="w-3 h-3" /> IA Optimizada
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span>
                  Parada actual:{' '}
                  <strong className="text-white">
                    {Math.min(activeRoute.current_stop_index + 1, activeRouteOrders.length)} de{' '}
                    {activeRouteOrders.length}
                  </strong>
                </span>
                <span className="font-mono text-zinc-300">
                  {activeRouteOrders.filter((o) => o.status === 'delivered').length} Entregados
                </span>
              </div>

              {/* Progress Bar */}
              <div className="w-full bg-zinc-800 h-2 rounded-full overflow-hidden">
                <div
                  className="bg-accent h-full transition-all duration-300"
                  style={{
                    width: `${(activeRoute.current_stop_index / activeRouteOrders.length) * 100}%`,
                  }}
                />
              </div>
            </div>

            {/* Current Stop Leaflet Map Preview */}
            {activeRouteOrders[activeRoute.current_stop_index] && (
              <div className="space-y-2">
                <span className="text-xs font-bold text-zinc-300 uppercase tracking-wider block px-1">
                  Próxima Parada en Mapa
                </span>
                <DeliveryTrackingMap
                  branchLat={branch.lat}
                  branchLng={branch.lng}
                  branchName={branch.name}
                  customerLat={
                    activeRouteOrders[activeRoute.current_stop_index].delivery_lat ||
                    branch.lat - 0.005
                  }
                  customerLng={
                    activeRouteOrders[activeRoute.current_stop_index].delivery_lng ||
                    branch.lng + 0.005
                  }
                  customerAddress={
                    activeRouteOrders[activeRoute.current_stop_index].delivery_address ||
                    'Dirección del cliente'
                  }
                  isNextStop={true}
                  routeGeometry={activeRoute.route_geometry}
                />
              </div>
            )}

            {/* Stops Sequence Cards */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-wider px-1">
                Secuencia de Paradas
              </h3>

              {activeRouteOrders.map((order, index) => {
                const isCurrent = index === activeRoute.current_stop_index;
                const isDelivered = order.status === 'delivered';
                const isPending = index > activeRoute.current_stop_index;

                const googleMapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${
                  order.delivery_lat || branch.lat
                },${order.delivery_lng || branch.lng}`;

                return (
                  <div
                    key={order.id}
                    className={`bg-[#18181B] border rounded-3xl p-5 space-y-4 shadow-xl transition ${
                      isCurrent
                        ? 'border-accent shadow-accent/10 ring-1 ring-accent/30'
                        : isDelivered
                        ? 'border-zinc-800 opacity-60'
                        : 'border-zinc-800 opacity-80'
                    }`}
                  >
                    {/* Header Stop Number */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span
                          className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs ${
                            isDelivered
                              ? 'bg-emerald-500 text-black'
                              : isCurrent
                              ? 'bg-accent text-black font-extrabold shadow-md shadow-accent/30'
                              : 'bg-zinc-800 text-zinc-400'
                          }`}
                        >
                          {isDelivered ? <CheckCircle className="w-4 h-4" /> : `#${index + 1}`}
                        </span>
                        <span className="font-bold text-white text-sm">
                          {formatOrderNumber(order.order_number)}
                        </span>
                      </div>

                      {isCurrent && (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-accent text-black animate-pulse">
                          Entregar Ahora
                        </span>
                      )}
                    </div>

                    {/* Customer & Address */}
                    <div className="space-y-1 text-xs">
                      <p className="font-semibold text-white">{order.customer_name}</p>
                      <a
                        href={googleMapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-zinc-300 hover:text-accent flex items-start gap-1 underline decoration-zinc-700 hover:decoration-accent transition"
                        title="Tocar para abrir en Google Maps"
                      >
                        <MapPin className="w-3.5 h-3.5 text-accent flex-shrink-0 mt-0.5" />
                        <span>{order.delivery_address || 'Dirección no especificada'}</span>
                        <ExternalLink className="w-2.5 h-2.5 flex-shrink-0 mt-0.5 text-zinc-500" />
                      </a>
                      {order.customer_phone && (
                        <p className="text-zinc-400 flex items-center gap-1 font-mono">
                          <Phone className="w-3.5 h-3.5 text-zinc-500" />
                          <a href={`tel:${order.customer_phone}`} className="hover:underline">
                            {order.customer_phone}
                          </a>
                        </p>
                      )}
                    </div>

                    {/* Cash & Change Information */}
                    {order.payment_method === 'cash' && (
                      <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-2xl text-xs space-y-1">
                        <div className="flex justify-between text-amber-300 font-bold">
                          <span>Cobrar en efectivo:</span>
                          <span className="font-mono">{formatCurrency(order.total_amount)}</span>
                        </div>
                        {order.cash_amount && (
                          <div className="flex justify-between text-emerald-400 font-semibold text-[11px]">
                            <span>Paga con {formatCurrency(order.cash_amount)} — Entregar vuelto:</span>
                            <span className="font-mono font-bold">
                              {formatCurrency(order.change_due || 0)}
                            </span>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Delivery Notes if any */}
                    {order.delivery_notes && (
                      <div className="p-2.5 bg-red-950/40 border border-red-500/30 rounded-xl text-xs text-red-300">
                        <span className="font-bold block">Incidencia:</span>
                        <span>{order.delivery_notes}</span>
                      </div>
                    )}

                    {/* Action Buttons */}
                    {isCurrent && (
                      <div className="space-y-2 pt-1">
                        <div className="grid grid-cols-2 gap-2">
                          <a
                            href={googleMapsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="py-2.5 px-3 bg-zinc-800 hover:bg-zinc-700 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition border border-zinc-700"
                          >
                            <Navigation className="w-3.5 h-3.5 text-sky-400" />
                            <span>Google Maps</span>
                          </a>

                          <button
                            onClick={() => setIssueModalOrder(order)}
                            className="py-2.5 px-3 bg-zinc-800 hover:bg-zinc-700 text-amber-300 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition border border-zinc-700"
                          >
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                            <span>Problema</span>
                          </button>
                        </div>

                        <button
                          onClick={() => handleMarkDelivered(order)}
                          className="w-full py-3 px-4 bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold text-sm rounded-xl transition flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20"
                        >
                          <CheckCircle className="w-4 h-4" />
                          <span>Marcar como Entregado</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          /* Waiting Orders Dispatch Screen */
          <div className="space-y-4">
            <div className="bg-[#18181B] border border-zinc-800 rounded-3xl p-5 shadow-xl space-y-2">
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <Bike className="w-5 h-5 text-accent" />
                Pedidos Listos para Despacho
              </h2>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Seleccioná los pedidos que vas a cargar en tu moto/bici. El algoritmo de IA y OSRM
                calculará la ruta más rápida y el orden óptimo de entregas.
              </p>
            </div>

            {waitingOrders.length === 0 ? (
              <div className="bg-[#18181B] border border-zinc-800 rounded-3xl p-8 text-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-zinc-900 border border-zinc-800 mx-auto flex items-center justify-center text-zinc-500">
                  <Clock className="w-6 h-6" />
                </div>
                <p className="text-sm font-semibold text-zinc-300">
                  No hay pedidos esperando delivery en este momento
                </p>
                <p className="text-xs text-zinc-500">
                  Los pedidos aparecerán aquí cuando la cocina los marque como listos.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {waitingOrders.map((order) => {
                  const isSelected = selectedOrderIds.includes(order.id);
                  const waitMinutes = Math.max(
                    0,
                    Math.round((Date.now() - new Date(order.created_at).getTime()) / 60000)
                  );

                  return (
                    <div
                      key={order.id}
                      onClick={() => toggleSelectOrder(order.id)}
                      className={`bg-[#18181B] border rounded-2xl p-4 cursor-pointer transition duration-150 space-y-2 shadow-md ${
                        isSelected
                          ? 'border-accent bg-[#1c1c20]'
                          : 'border-zinc-800 hover:border-zinc-700'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => {}}
                            className="rounded bg-zinc-900 border-zinc-700 text-accent focus:ring-0 w-4 h-4"
                          />
                          <span className="font-black text-white text-sm font-mono">
                            {formatOrderNumber(order.order_number)}
                          </span>
                        </div>
                        <span className="text-xs text-zinc-400 font-mono flex items-center gap-1">
                          <Clock className="w-3 h-3 text-zinc-500" />
                          {waitMinutes} min esperando
                        </span>
                      </div>

                      <div className="text-xs text-zinc-300 pl-6 space-y-0.5">
                        <p className="font-semibold text-white">{order.customer_name}</p>
                        <a
                          href={getGoogleMapsUrl(order.delivery_address, order.delivery_lat, order.delivery_lng)}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="text-zinc-400 hover:text-accent flex items-center gap-1 truncate underline decoration-zinc-800 hover:decoration-accent"
                          title="Tocar para ver en Google Maps"
                        >
                          <MapPin className="w-3.5 h-3.5 text-accent flex-shrink-0" />
                          <span className="truncate">{order.delivery_address || 'Dirección de entrega'}</span>
                          <ExternalLink className="w-2.5 h-2.5 text-zinc-500 flex-shrink-0" />
                        </a>
                      </div>

                      <div className="pl-6 pt-1 flex items-center justify-between text-xs border-t border-zinc-800/60">
                        <span className="text-zinc-400 uppercase font-mono text-[11px]">
                          {order.payment_method === 'cash' ? 'Efectivo' : 'Online'}
                        </span>
                        <span className="font-bold text-accent font-mono">
                          {formatCurrency(order.total_amount)}
                        </span>
                      </div>
                    </div>
                  );
                })}

                {/* Optimize Route Button */}
                <div className="pt-2 sticky bottom-4">
                  <button
                    onClick={handleOptimizeRoute}
                    disabled={selectedOrderIds.length === 0 || isOptimizing}
                    className="w-full py-4 px-5 bg-accent hover:bg-accent-hover text-black font-extrabold text-sm rounded-2xl transition shadow-xl shadow-accent/20 flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>
                      {isOptimizing
                        ? 'Calculando ruta con IA & OSRM...'
                        : `Calcular Ruta Óptima (${selectedOrderIds.length} pedidos)`}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Issue / Problem Modal */}
        {issueModalOrder && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
            <div className="bg-[#18181B] border border-zinc-800 w-full max-w-sm rounded-3xl p-6 shadow-2xl space-y-4">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-400" />
                Registrar Incidencia
              </h3>
              <p className="text-xs text-zinc-400">
                Detalla el motivo por el cual no se pudo completar la entrega de{' '}
                <strong className="text-white">
                  {formatOrderNumber(issueModalOrder.order_number)}
                </strong>
                .
              </p>

              <textarea
                rows={3}
                required
                placeholder="Ej: No atiende el timbre ni llamadas telefónicas..."
                value={issueNote}
                onChange={(e) => setIssueNote(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-accent"
              />

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIssueModalOrder(null)}
                  className="px-4 py-2 text-xs text-zinc-400 hover:text-white transition"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleSaveIssue}
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs rounded-xl transition"
                >
                  Guardar Nota
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default function DeliveryPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#09090B] flex items-center justify-center text-zinc-500">
          <div className="w-8 h-8 border-2 border-accent border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <DeliveryContent />
    </Suspense>
  );
}

