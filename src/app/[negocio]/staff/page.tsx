'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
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
  ChevronDown,
  Layers,
  GripVertical,
  CheckCircle2,
} from 'lucide-react';
import { Order, OrderStatus, Branch } from '@/types/database';
import { formatCurrency, formatOrderNumber, isValidUUID } from '@/lib/utils/format';
import { getGoogleMapsUrl } from '@/lib/utils/geo';
import { MOCK_ORDERS, getBusinessData, getDeletedBranchIds } from '@/lib/mockData';
import { createClient } from '@/lib/supabase/client';
import LogoutButton from '@/components/auth/LogoutButton';

function StaffKdsContent() {
  const routeParams = useParams();
  const searchParams = useSearchParams();
  const branchParam = searchParams?.get('branch') || '';
  const negocio = (routeParams?.negocio as string) || 'mankerz-burger';
  const tenantData = getBusinessData(negocio);

  const [orders, setOrders] = useState<Order[]>(() => {
    const deletedIds = getDeletedBranchIds(tenantData.business.id, negocio);
    return (tenantData.orders || []).filter((o) => !deletedIds.includes(o.branch_id));
  });
  const [branches, setBranches] = useState<Branch[]>(() => {
    const deletedIds = getDeletedBranchIds(tenantData.business.id, negocio);
    return (tenantData.branches || []).filter((b) => !deletedIds.includes(b.id));
  });
  const [selectedBranchId, setSelectedBranchId] = useState<string>(branchParam || '');
  const [showBranchModal, setShowBranchModal] = useState<boolean>(false);
  const [filterType, setFilterType] = useState<string>('all');
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [draggedOrderId, setDraggedOrderId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<'pending' | 'preparing' | 'ready' | 'delivered' | null>(null);

  // Load branches & orders & subscribe to Supabase Realtime
  useEffect(() => {
    let channel: any = null;

    async function loadData() {
      const fallback = getBusinessData(negocio);
      try {
        const supabase = createClient();
        const { data: biz } = await supabase
          .from('businesses')
          .select('id')
          .eq('slug', negocio)
          .single();

        const bizId = biz?.id || fallback.business.id;
        const deletedBranchIds = getDeletedBranchIds(bizId, negocio);

        let validBranches: Branch[] = [];
        if (biz) {
          // Fetch branches for this business
          const { data: dbBranches } = await supabase
            .from('branches')
            .select('*')
            .eq('business_id', biz.id)
            .order('name', { ascending: true });

          validBranches = (dbBranches || []).filter((b) => !deletedBranchIds.includes(b.id));
        } else {
          validBranches = (fallback.branches || []).filter((b) => !deletedBranchIds.includes(b.id));
        }

        setBranches(validBranches);

        const savedBranch = typeof window !== 'undefined' ? localStorage.getItem(`mankerz_kds_branch_${negocio}`) : null;
        const isSavedValid = savedBranch && (savedBranch === 'all' || validBranches.some((b) => b.id === savedBranch));
        const effectiveSavedBranch = isSavedValid ? savedBranch : null;

        if (branchParam && validBranches.some((b) => b.id === branchParam)) {
          setSelectedBranchId(branchParam);
          setShowBranchModal(false);
        } else if (validBranches.length > 1) {
          if (effectiveSavedBranch) {
            setSelectedBranchId(effectiveSavedBranch);
            setShowBranchModal(false);
          } else {
            setShowBranchModal(true);
          }
        } else if (validBranches.length === 1) {
          setSelectedBranchId(validBranches[0].id);
          setShowBranchModal(false);
        } else {
          setSelectedBranchId('');
          setShowBranchModal(false);
        }

        // Fetch orders
        let validOrders: Order[] = [];
        if (biz) {
          const { data: dbOrders } = await supabase
            .from('orders')
            .select('*')
            .eq('business_id', biz.id)
            .in('status', ['pending', 'preparing', 'ready', 'waiting_delivery'])
            .order('created_at', { ascending: true });

          validOrders = (dbOrders || []).filter((o) => !deletedBranchIds.includes(o.branch_id));
        } else {
          validOrders = (fallback.orders || []).filter((o) => !deletedBranchIds.includes(o.branch_id));
        }

        setOrders(validOrders);

        // Realtime listener
        channel = supabase
          .channel('staff-kds-realtime')
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'orders' },
            (payload) => {
              if (payload.eventType === 'INSERT') {
                const newOrder = payload.new as Order;
                if (!deletedBranchIds.includes(newOrder.branch_id)) {
                  setOrders((prev) => [newOrder, ...prev]);
                }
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

    loadData();

    return () => {
      if (channel) {
        const supabase = createClient();
        supabase.removeChannel(channel);
      }
    };
  }, [negocio, branchParam]);

  // Handle branch selection
  const handleSelectBranch = (branchId: string) => {
    setSelectedBranchId(branchId);
    setShowBranchModal(false);
    if (typeof window !== 'undefined') {
      localStorage.setItem(`mankerz_kds_branch_${negocio}`, branchId);
      const url = new URL(window.location.href);
      if (branchId) {
        url.searchParams.set('branch', branchId);
      } else {
        url.searchParams.delete('branch');
      }
      window.history.replaceState(null, '', url.toString());
    }
  };

  const activeBranch = branches.find((b) => b.id === selectedBranchId);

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
      if (isValidUUID(order.id)) {
        const supabase = createClient();
        await supabase
          .from('orders')
          .update({ status: nextStatus, updated_at: new Date().toISOString() })
          .eq('id', order.id);
      }
    } catch (err) {
      console.warn('Update order status error:', err);
    }
  };

  // Drag & Drop handlers for moving orders between KDS columns
  const handleDragStart = (e: React.DragEvent, orderId: string) => {
    setDraggedOrderId(orderId);
    e.dataTransfer.setData('text/plain', orderId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragEnd = () => {
    setDraggedOrderId(null);
    setDragOverColumn(null);
  };

  const handleDragOver = (e: React.DragEvent, columnKey: 'pending' | 'preparing' | 'ready' | 'delivered') => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverColumn !== columnKey) {
      setDragOverColumn(columnKey);
    }
  };

  const handleDragLeave = (e: React.DragEvent, columnKey: 'pending' | 'preparing' | 'ready' | 'delivered') => {
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    if (dragOverColumn === columnKey) {
      setDragOverColumn(null);
    }
  };

  const handleDrop = async (e: React.DragEvent, targetColumn: 'pending' | 'preparing' | 'ready' | 'delivered') => {
    e.preventDefault();
    setDragOverColumn(null);
    const orderId = e.dataTransfer.getData('text/plain') || draggedOrderId;
    if (!orderId) return;

    const order = orders.find((o) => o.id === orderId);
    if (!order) return;

    let nextStatus: OrderStatus = 'pending';
    if (targetColumn === 'pending') {
      nextStatus = 'pending';
    } else if (targetColumn === 'preparing') {
      nextStatus = 'preparing';
    } else if (targetColumn === 'ready') {
      nextStatus = order.order_type === 'delivery' ? 'waiting_delivery' : 'ready';
    } else if (targetColumn === 'delivered') {
      nextStatus = 'delivered';
    }

    setDraggedOrderId(null);
    if (order.status === nextStatus) return;

    await advanceOrderStatus(order, nextStatus);
  };

  // Filter orders by selected branch (if branch chosen)
  const branchFilteredOrders = orders.filter((o) => {
    if (!selectedBranchId || selectedBranchId === 'all') return true;
    return o.branch_id === selectedBranchId;
  });

  // Filter orders by modality
  const filteredOrders = branchFilteredOrders.filter((o) => {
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

          {/* Multi-Branch Selector in Header */}
          {branches.length > 1 && (
            <button
              onClick={() => setShowBranchModal(true)}
              className="flex items-center gap-2 px-3 py-1.5 rounded-2xl bg-zinc-900 border border-zinc-800 hover:border-accent text-zinc-300 hover:text-white transition shadow-sm group"
              title="Cambiar sucursal de cocina"
            >
              <Building2 className="w-3.5 h-3.5 text-accent group-hover:scale-110 transition-transform flex-shrink-0" />
              <div className="text-left">
                <span className="text-[9px] text-zinc-500 font-bold uppercase block leading-none">
                  Cocina
                </span>
                <span className="text-xs font-bold text-white flex items-center gap-1">
                  <span className="truncate max-w-[140px] sm:max-w-[200px]">
                    {activeBranch ? activeBranch.name : (selectedBranchId === 'all' ? 'Todas las sucursales' : 'Elegir sucursal')}
                  </span>
                  <span className="text-zinc-500 text-[10px]">▼</span>
                </span>
              </div>
            </button>
          )}

          {branches.length === 1 && (
            <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-400">
              <MapPin className="w-3.5 h-3.5 text-accent" />
              <span className="font-semibold text-zinc-300">{branches[0].name}</span>
            </div>
          )}

          {/* Quick Filters */}
          <div className="hidden sm:flex items-center gap-1.5 ml-2 bg-zinc-900 border border-zinc-800 p-1 rounded-2xl">
            <button
              onClick={() => setFilterType('all')}
              className={`px-3 py-1 rounded-xl text-xs font-semibold transition ${
                filterType === 'all'
                  ? 'bg-zinc-800 text-white shadow-sm'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Todos ({branchFilteredOrders.length})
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
          <div className="hidden xl:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-900/90 border border-zinc-800 text-xs text-zinc-400">
            <GripVertical className="w-3.5 h-3.5 text-accent animate-pulse" />
            <span>Arrastrar y soltar activado</span>
          </div>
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
          <LogoutButton />
        </div>
      </header>

      {/* Kanban Board Columns (Desktop-first) with Drag & Drop */}
      <main className="flex-1 p-4 sm:p-6 grid grid-cols-1 md:grid-cols-3 gap-5 overflow-x-auto">
        {/* Column 1: Pendientes */}
        <div
          onDragOver={(e) => handleDragOver(e, 'pending')}
          onDragLeave={(e) => handleDragLeave(e, 'pending')}
          onDrop={(e) => handleDrop(e, 'pending')}
          className={`bg-[#121215] border rounded-3xl flex flex-col max-h-[calc(100vh-5rem)] overflow-hidden shadow-2xl transition-all duration-200 ${
            dragOverColumn === 'pending'
              ? 'border-zinc-400 ring-2 ring-zinc-400/40 bg-zinc-900/60 shadow-zinc-900/50'
              : 'border-zinc-800/90'
          }`}
        >
          <div className="p-4 border-b border-zinc-800 flex items-center justify-between bg-zinc-900/50">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-zinc-400 animate-pulse" />
              <h2 className="font-bold text-white text-sm uppercase tracking-wider">
                Pendientes
              </h2>
            </div>
            <div className="flex items-center gap-2">
              {draggedOrderId && (
                <span className="text-[10px] font-semibold text-zinc-400 animate-pulse">
                  Soltar aquí
                </span>
              )}
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-zinc-800 text-zinc-300">
                {pendingOrders.length}
              </span>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {dragOverColumn === 'pending' && (
              <div className="border-2 border-dashed border-zinc-500 bg-zinc-800/40 rounded-2xl p-4 text-center text-xs font-semibold text-zinc-300 animate-pulse">
                Soltar para mover a Pendientes
              </div>
            )}
            {pendingOrders.length === 0 ? (
              <div className="text-center py-12 text-zinc-600 text-xs border border-dashed border-zinc-800/60 rounded-2xl p-6">
                Sin pedidos pendientes de aceptación
              </div>
            ) : (
              pendingOrders.map((order) => (
                <KdsOrderCard
                  key={order.id}
                  order={order}
                  isDragging={draggedOrderId === order.id}
                  onDragStart={(e) => handleDragStart(e, order.id)}
                  onDragEnd={handleDragEnd}
                  elapsedMinutes={getElapsedTimeMinutes(order.created_at)}
                  branchName={selectedBranchId === 'all' ? branches.find((b) => b.id === order.branch_id)?.name : undefined}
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
        <div
          onDragOver={(e) => handleDragOver(e, 'preparing')}
          onDragLeave={(e) => handleDragLeave(e, 'preparing')}
          onDrop={(e) => handleDrop(e, 'preparing')}
          className={`bg-[#121215] border rounded-3xl flex flex-col max-h-[calc(100vh-5rem)] overflow-hidden shadow-2xl transition-all duration-200 ${
            dragOverColumn === 'preparing'
              ? 'border-amber-400 ring-2 ring-amber-400/40 bg-amber-950/20 shadow-amber-950/40'
              : 'border-zinc-800/90'
          }`}
        >
          <div className="p-4 border-b border-zinc-800 flex items-center justify-between bg-zinc-900/50">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse" />
              <h2 className="font-bold text-white text-sm uppercase tracking-wider">
                En Cocina / Preparación
              </h2>
            </div>
            <div className="flex items-center gap-2">
              {draggedOrderId && (
                <span className="text-[10px] font-semibold text-amber-400 animate-pulse">
                  Soltar aquí
                </span>
              )}
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20">
                {preparingOrders.length}
              </span>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {dragOverColumn === 'preparing' && (
              <div className="border-2 border-dashed border-amber-500/80 bg-amber-500/10 rounded-2xl p-4 text-center text-xs font-semibold text-amber-300 animate-pulse">
                Soltar para mover a En Preparación
              </div>
            )}
            {preparingOrders.length === 0 ? (
              <div className="text-center py-12 text-zinc-600 text-xs border border-dashed border-zinc-800/60 rounded-2xl p-6">
                La cocina está al día. No hay pedidos marchando.
              </div>
            ) : (
              preparingOrders.map((order) => (
                <KdsOrderCard
                  key={order.id}
                  order={order}
                  isDragging={draggedOrderId === order.id}
                  onDragStart={(e) => handleDragStart(e, order.id)}
                  onDragEnd={handleDragEnd}
                  elapsedMinutes={getElapsedTimeMinutes(order.created_at)}
                  branchName={selectedBranchId === 'all' ? branches.find((b) => b.id === order.branch_id)?.name : undefined}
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
        <div
          onDragOver={(e) => handleDragOver(e, 'ready')}
          onDragLeave={(e) => handleDragLeave(e, 'ready')}
          onDrop={(e) => handleDrop(e, 'ready')}
          className={`bg-[#121215] border rounded-3xl flex flex-col max-h-[calc(100vh-5rem)] overflow-hidden shadow-2xl transition-all duration-200 ${
            dragOverColumn === 'ready'
              ? 'border-emerald-400 ring-2 ring-emerald-400/40 bg-emerald-950/20 shadow-emerald-950/40'
              : 'border-zinc-800/90'
          }`}
        >
          <div className="p-4 border-b border-zinc-800 flex items-center justify-between bg-zinc-900/50">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
              <h2 className="font-bold text-white text-sm uppercase tracking-wider">
                Listos / Esperando Delivery
              </h2>
            </div>
            <div className="flex items-center gap-2">
              {draggedOrderId && (
                <span className="text-[10px] font-semibold text-emerald-400 animate-pulse">
                  Soltar aquí
                </span>
              )}
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                {readyOrders.length}
              </span>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {dragOverColumn === 'ready' && (
              <div className="border-2 border-dashed border-emerald-500/80 bg-emerald-500/10 rounded-2xl p-4 text-center text-xs font-semibold text-emerald-300 animate-pulse">
                Soltar para mover a Listos para Entrega
              </div>
            )}
            {readyOrders.length === 0 ? (
              <div className="text-center py-12 text-zinc-600 text-xs border border-dashed border-zinc-800/60 rounded-2xl p-6">
                No hay pedidos en espera de cadete
              </div>
            ) : (
              readyOrders.map((order) => (
                <KdsOrderCard
                  key={order.id}
                  order={order}
                  isDragging={draggedOrderId === order.id}
                  onDragStart={(e) => handleDragStart(e, order.id)}
                  onDragEnd={handleDragEnd}
                  elapsedMinutes={getElapsedTimeMinutes(order.created_at)}
                  branchName={selectedBranchId === 'all' ? branches.find((b) => b.id === order.branch_id)?.name : undefined}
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

      {/* Floating Drop Zone to Finish / Mark as Delivered while Dragging */}
      {draggedOrderId && (
        <div className="px-4 sm:px-6 pb-4 animate-in fade-in slide-in-from-bottom-2 duration-150">
          <div
            onDragOver={(e) => handleDragOver(e, 'delivered')}
            onDragLeave={(e) => handleDragLeave(e, 'delivered')}
            onDrop={(e) => handleDrop(e, 'delivered')}
            className={`p-4 rounded-2xl border-2 border-dashed transition-all flex items-center justify-center gap-3 cursor-pointer ${
              dragOverColumn === 'delivered'
                ? 'border-emerald-400 bg-emerald-500/25 text-emerald-200 scale-[1.01] shadow-2xl shadow-emerald-950/50'
                : 'border-zinc-700 bg-zinc-900/90 text-zinc-400 hover:border-emerald-500/60 hover:text-emerald-300'
            }`}
          >
            <CheckCircle2 className="w-5 h-5 text-emerald-400 animate-bounce" />
            <span className="text-xs font-bold uppercase tracking-wider">
              Soltar aquí para marcar como ENTREGADO / COMPLETADO
            </span>
          </div>
        </div>
      )}

      {/* Multi-Branch KDS Selector Modal */}
      {showBranchModal && branches.length > 1 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in">
          <div className="bg-[#18181B] border border-zinc-800 w-full max-w-xl rounded-3xl p-6 sm:p-7 shadow-2xl space-y-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-accent text-black flex items-center justify-center shadow-lg shadow-accent/20">
                  <ChefHat className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-lg font-black text-white tracking-tight">
                    Seleccioná la Cocina a Gestionar
                  </h2>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Este negocio cuenta con <strong className="text-white">{branches.length} locales</strong>. Elegí qué KDS querés abrir en esta pantalla:
                  </p>
                </div>
              </div>

              {selectedBranchId && (
                <button
                  onClick={() => setShowBranchModal(false)}
                  className="w-8 h-8 rounded-xl bg-zinc-800 text-zinc-400 hover:text-white flex items-center justify-center transition"
                  title="Cerrar modal"
                >
                  ✕
                </button>
              )}
            </div>

            {/* Branch Cards List */}
            <div className="grid grid-cols-1 gap-3">
              {branches.map((b) => {
                const isCurrent = selectedBranchId === b.id;
                const branchOrderCount = orders.filter(
                  (o) => o.branch_id === b.id && ['pending', 'preparing', 'ready', 'waiting_delivery'].includes(o.status)
                ).length;

                return (
                  <button
                    key={b.id}
                    onClick={() => handleSelectBranch(b.id)}
                    className={`p-4 rounded-2xl border text-left transition flex items-center justify-between gap-4 group ${
                      isCurrent
                        ? 'bg-accent/10 border-accent shadow-lg shadow-accent/10'
                        : 'bg-zinc-900/80 border-zinc-800 hover:border-zinc-700 hover:bg-zinc-850'
                    }`}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-white text-sm group-hover:text-accent transition">
                          {b.name}
                        </span>
                        {isCurrent && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-accent text-black">
                            Activa
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-zinc-400 flex items-center gap-1.5 truncate">
                        <MapPin className="w-3.5 h-3.5 text-zinc-500 flex-shrink-0" />
                        <span className="truncate">{b.address}</span>
                      </p>
                      <div className="flex items-center gap-2 pt-1 text-[11px] text-zinc-500">
                        {b.enable_delivery && <span>• Delivery</span>}
                        {b.enable_takeaway && <span>• Retiro</span>}
                        {b.enable_dine_in && <span>• Salón</span>}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 flex-shrink-0">
                      <span className={`px-2.5 py-1 rounded-xl text-xs font-bold font-mono ${
                        branchOrderCount > 0
                          ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                          : 'bg-zinc-800 text-zinc-500'
                      }`}>
                        {branchOrderCount} {branchOrderCount === 1 ? 'pedido' : 'pedidos'}
                      </span>
                      <div className={`w-8 h-8 rounded-xl flex items-center justify-center transition ${
                        isCurrent
                          ? 'bg-accent text-black font-bold'
                          : 'bg-zinc-800 text-zinc-400 group-hover:bg-accent group-hover:text-black'
                      }`}>
                        <ArrowRight className="w-4 h-4" />
                      </div>
                    </div>
                  </button>
                );
              })}

              {/* View all branches option for master admin */}
              <button
                onClick={() => handleSelectBranch('all')}
                className={`p-4 rounded-2xl border text-left transition flex items-center justify-between gap-4 group ${
                  selectedBranchId === 'all'
                    ? 'bg-accent/10 border-accent shadow-lg shadow-accent/10'
                    : 'bg-zinc-900/40 border-dashed border-zinc-800 hover:border-zinc-700'
                }`}
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-white text-xs group-hover:text-accent transition">
                      Ver Cocina Global (Todas las sucursales)
                    </span>
                    {selectedBranchId === 'all' && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-accent text-black">
                        Activa
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-zinc-500">
                    Muestra todos los pedidos de todos los locales en un solo tablero maestro.
                  </p>
                </div>
                <div className="flex items-center gap-2 text-xs font-semibold text-zinc-400 group-hover:text-white">
                  <span>Abrir todas</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Individual KDS Order Card
function KdsOrderCard({
  order,
  elapsedMinutes,
  actionButton,
  branchName,
  isDragging,
  onDragStart,
  onDragEnd,
}: {
  order: Order;
  elapsedMinutes: number;
  actionButton: React.ReactNode;
  branchName?: string;
  isDragging?: boolean;
  onDragStart?: (e: React.DragEvent) => void;
  onDragEnd?: (e: React.DragEvent) => void;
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
      draggable={true}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      className={`bg-[#18181B] border rounded-2xl p-4 space-y-3.5 shadow-lg transition-all duration-150 cursor-grab active:cursor-grabbing select-none ${
        isDragging
          ? 'opacity-35 scale-[0.98] border-dashed border-accent ring-2 ring-accent/30 shadow-2xl'
          : isUrgent
          ? 'border-red-500/50 shadow-red-950/20 hover:border-red-500/80 hover:scale-[1.01]'
          : 'border-zinc-800 hover:border-zinc-700 hover:shadow-xl hover:scale-[1.01]'
      }`}
    >
      {/* Header: Order Number & Modality & Time & Drag Grip */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 text-zinc-500 hover:text-accent transition-colors" title="Arrastrar pedido">
            <GripVertical className="w-4 h-4 text-zinc-500 group-hover:text-accent flex-shrink-0" />
            <span className="text-base font-black text-white font-mono">
              {formatOrderNumber(order.order_number)}
            </span>
          </div>
          {getModalityBadge()}
          {branchName && (
            <span className="hidden sm:inline-flex items-center gap-1 text-[10px] text-zinc-400 bg-zinc-900 border border-zinc-800 px-2 py-0.5 rounded-full font-medium">
              <MapPin className="w-2.5 h-2.5 text-accent" />
              <span>{branchName}</span>
            </span>
          )}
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
            onDragStart={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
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
      <div
        className="pt-1"
        onDragStart={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
      >
        {actionButton}
      </div>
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

