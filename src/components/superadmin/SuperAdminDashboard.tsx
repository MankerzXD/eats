'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import {
  Crown,
  Store,
  TrendingUp,
  ShoppingBag,
  AlertTriangle,
  Search,
  RefreshCw,
  ExternalLink,
  PauseCircle,
  Ban,
  PlayCircle,
  Trash2,
  CalendarPlus,
  CreditCard,
  CheckCircle2,
  Clock,
  Users,
  MapPin,
  Package,
  X,
  Loader2,
  Check,
} from 'lucide-react';
import { BusinessStatus, BusinessPaymentStatus } from '@/types/database';
import { formatCurrency } from '@/lib/utils/format';
import LogoutButton from '@/components/auth/LogoutButton';

interface EnrichedBusiness {
  id: string;
  name: string;
  slug: string;
  logo_url: string | null;
  accent_color: string;
  owner_id: string | null;
  owner_email: string | null;
  status: BusinessStatus;
  payment_status: BusinessPaymentStatus;
  subscription_ends_at: string | null;
  grace_period_ends_at: string | null;
  created_at: string;
  updated_at: string;
  metrics: {
    branches_count: number;
    products_count: number;
    staff_count: number;
    total_orders: number;
    orders_30d: number;
    orders_7d: number;
    total_revenue: number;
    revenue_30d: number;
    avg_ticket: number;
    last_order_at: string | null;
  };
}

interface SummaryKPIs {
  totalBusinesses: number;
  activeCount: number;
  trialCount: number;
  pausedCount: number;
  suspendedCount: number;
  pastDueCount: number;
  totalGmv: number;
  gmv30d: number;
  totalOrders: number;
  orders30d: number;
}

function formatRelativeTime(isoDate: string | null): string {
  if (!isoDate) return 'Sin pedidos aún';
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return 'Hace instantes';
  if (mins < 60) return `Hace ${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `Hace ${hours} h`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `Hace ${days} día${days === 1 ? '' : 's'}`;
  const months = Math.floor(days / 30);
  return `Hace ${months} mes${months === 1 ? '' : 'es'}`;
}

function formatShortDate(isoDate: string | null): string {
  if (!isoDate) return '—';
  return new Date(isoDate).toLocaleDateString('es-AR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export default function SuperAdminDashboard() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [authReady, setAuthReady] = useState(false);
  const [adminEmail, setAdminEmail] = useState<string>('');
  const [summary, setSummary] = useState<SummaryKPIs | null>(null);
  const [businesses, setBusinesses] = useState<EnrichedBusiness[]>([]);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Filters & sorting
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | BusinessStatus | 'debt'>('all');
  const [sortBy, setSortBy] = useState<'recent' | 'revenue' | 'orders' | 'expiry'>('recent');

  // Action Modals
  const [suspendTarget, setSuspendTarget] = useState<EnrichedBusiness | null>(null);
  const [suspendMode, setSuspendMode] = useState<'suspended' | 'paused'>('suspended');
  const [suspendReason, setSuspendReason] = useState('Falta de pago de la suscripción mensual');
  const [markAsPastDue, setMarkAsPastDue] = useState(true);
  const [notifyOwnerEmail, setNotifyOwnerEmail] = useState(true);

  const [billingTarget, setBillingTarget] = useState<EnrichedBusiness | null>(null);
  const [billingPaymentStatus, setBillingPaymentStatus] = useState<BusinessPaymentStatus>('paid');
  const [billingExtendDays, setBillingExtendDays] = useState<number>(30);

  const [deleteTarget, setDeleteTarget] = useState<EnrichedBusiness | null>(null);
  const [deleteConfirmSlug, setDeleteConfirmSlug] = useState('');

  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/superadmin/businesses', { cache: 'no-store' });
      const data = await res.json();

      if (res.status === 401) {
        router.replace('/login?next=/superadmin');
        return;
      }
      if (res.status === 403) {
        router.replace('/login?error=unauthorized');
        return;
      }
      if (!res.ok) {
        throw new Error(data.error || 'Error al cargar negocios.');
      }

      setAdminEmail(data.adminEmail || '');
      setSummary(data.summary);
      setBusinesses(data.businesses || []);
      setAuthReady(true);
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message || 'Error de conexión.' });
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Quick Activate / Reactivate
  const handleQuickActivate = async (biz: EnrichedBusiness) => {
    setActionLoadingId(biz.id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/superadmin/businesses/${biz.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: 'active',
          payment_status: 'paid',
          notifyOwner: true,
        }),
      });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || 'No se pudo activar.');
      setFeedback({
        type: 'success',
        text: `¡${biz.name} reactivado y marcado al día!${data.emailSent ? ' Se avisó al dueño por mail.' : ''}`,
      });
      await fetchData();
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setActionLoadingId(null);
    }
  };

  // Confirm Suspend or Pause
  const handleConfirmSuspendOrPause = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!suspendTarget) return;

    setActionLoadingId(suspendTarget.id);
    setFeedback(null);
    try {
      const payload: Record<string, any> = {
        status: suspendMode,
        reason: suspendReason,
        notifyOwner: notifyOwnerEmail,
      };
      if (suspendMode === 'suspended' && markAsPastDue) {
        payload.payment_status = 'past_due';
      }

      const res = await fetch(`/api/superadmin/businesses/${suspendTarget.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || 'No se pudo actualizar.');

      setFeedback({
        type: 'success',
        text: `${suspendTarget.name} fue ${
          suspendMode === 'suspended' ? 'suspendido' : 'pausado'
        } correctamente.${data.emailSent ? ' Notificación enviada al dueño.' : ''}`,
      });
      setSuspendTarget(null);
      await fetchData();
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setActionLoadingId(null);
    }
  };

  // Confirm Billing / Subscription Update
  const handleConfirmBilling = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!billingTarget) return;

    setActionLoadingId(billingTarget.id);
    setFeedback(null);
    try {
      const payload: Record<string, any> = {
        payment_status: billingPaymentStatus,
      };
      if (billingExtendDays > 0) {
        payload.extendDays = billingExtendDays;
      }

      const res = await fetch(`/api/superadmin/businesses/${billingTarget.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || 'No se pudo actualizar suscripción.');

      setFeedback({
        type: 'success',
        text: `Suscripción y pago de ${billingTarget.name} actualizados.`,
      });
      setBillingTarget(null);
      await fetchData();
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setActionLoadingId(null);
    }
  };

  // Confirm Permanent Delete
  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleteConfirmSlug.trim() !== deleteTarget.slug) return;

    setActionLoadingId(deleteTarget.id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/superadmin/businesses/${deleteTarget.id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || 'No se pudo eliminar el negocio.');

      setFeedback({
        type: 'success',
        text: `El negocio "${deleteTarget.name}" (/${deleteTarget.slug}) fue eliminado por completo.`,
      });
      setDeleteTarget(null);
      setDeleteConfirmSlug('');
      await fetchData();
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setActionLoadingId(null);
    }
  };

  // Filtered and sorted businesses
  const visibleBusinesses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = businesses.filter((b) => {
      if (statusFilter === 'debt') {
        if (b.payment_status !== 'past_due' && b.payment_status !== 'unpaid') return false;
      } else if (statusFilter !== 'all') {
        if (b.status !== statusFilter) return false;
      }

      if (!q) return true;
      return (
        b.name.toLowerCase().includes(q) ||
        b.slug.toLowerCase().includes(q) ||
        (b.owner_email || '').toLowerCase().includes(q)
      );
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'revenue') return b.metrics.total_revenue - a.metrics.total_revenue;
      if (sortBy === 'orders') return b.metrics.total_orders - a.metrics.total_orders;
      if (sortBy === 'expiry') {
        const ta = a.subscription_ends_at ? new Date(a.subscription_ends_at).getTime() : Infinity;
        const tb = b.subscription_ends_at ? new Date(b.subscription_ends_at).getTime() : Infinity;
        return ta - tb;
      }
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  }, [businesses, searchQuery, statusFilter, sortBy]);

  // Loading Screen
  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#09090B] flex items-center justify-center text-zinc-400">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-2 border-accent border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs">Cargando panel...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100 pb-20">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-[#09090B]/90 backdrop-blur-md border-b border-zinc-800/80 px-4 py-3.5">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-accent text-black flex items-center justify-center shadow-lg shadow-accent/20">
              <Crown className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base font-black text-white tracking-tight flex items-center gap-2">
                Mankerz Eats · Super Admin
              </h1>
              <p className="text-[11px] text-zinc-400 font-mono">{adminEmail}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fetchData}
              disabled={loading}
              className="px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-semibold text-zinc-300 flex items-center gap-1.5 transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-accent' : ''}`} />
              <span>Actualizar</span>
            </button>
            <LogoutButton />
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 pt-6 space-y-6">
        {/* Feedback Banner */}
        {feedback && (
          <div
            className={`p-3.5 rounded-2xl border text-xs flex items-center justify-between gap-3 ${
              feedback.type === 'success'
                ? 'bg-emerald-950/50 border-emerald-500/30 text-emerald-300'
                : 'bg-rose-950/50 border-rose-500/30 text-rose-300'
            }`}
          >
            <div className="flex items-center gap-2">
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 flex-shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="p-1 hover:bg-white/10 rounded-lg"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* KPI Cards */}
        {summary && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-[#18181B] border border-zinc-800 rounded-3xl p-5 space-y-2 shadow-xl">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-400">Negocios Totales</span>
                <div className="w-8 h-8 rounded-xl bg-accent/10 text-accent flex items-center justify-center">
                  <Store className="w-4 h-4" />
                </div>
              </div>
              <div className="text-3xl font-black text-white font-mono">
                {summary.totalBusinesses}
              </div>
              <div className="flex flex-wrap gap-2 text-[11px] text-zinc-400">
                <span className="text-emerald-400">{summary.activeCount} activos</span>
                <span>·</span>
                <span className="text-sky-400">{summary.trialCount} prueba</span>
                <span>·</span>
                <span className="text-amber-400">{summary.pausedCount} pausados</span>
                <span>·</span>
                <span className="text-rose-400">{summary.suspendedCount} susp.</span>
              </div>
            </div>

            <div className="bg-[#18181B] border border-zinc-800 rounded-3xl p-5 space-y-2 shadow-xl">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-400">Ventas Procesadas (GMV)</span>
                <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
                  <TrendingUp className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-black text-emerald-400 font-mono truncate">
                {formatCurrency(summary.totalGmv)}
              </div>
              <p className="text-[11px] text-zinc-400">
                Últimos 30 días:{' '}
                <strong className="text-zinc-200 font-mono">
                  {formatCurrency(summary.gmv30d)}
                </strong>
              </p>
            </div>

            <div className="bg-[#18181B] border border-zinc-800 rounded-3xl p-5 space-y-2 shadow-xl">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-400">Pedidos Totales</span>
                <div className="w-8 h-8 rounded-xl bg-sky-500/10 text-sky-400 flex items-center justify-center">
                  <ShoppingBag className="w-4 h-4" />
                </div>
              </div>
              <div className="text-3xl font-black text-white font-mono">
                {summary.totalOrders}
              </div>
              <p className="text-[11px] text-zinc-400">
                Últimos 30 días:{' '}
                <strong className="text-zinc-200 font-mono">{summary.orders30d}</strong> órdenes
              </p>
            </div>

            <button
              type="button"
              onClick={() => setStatusFilter(statusFilter === 'debt' ? 'all' : 'debt')}
              className={`text-left bg-[#18181B] border rounded-3xl p-5 space-y-2 shadow-xl transition ${
                statusFilter === 'debt'
                  ? 'border-rose-500 bg-rose-950/20'
                  : 'border-zinc-800 hover:border-zinc-700'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-400">Pagos Pendientes / Mora</span>
                <div className="w-8 h-8 rounded-xl bg-rose-500/10 text-rose-400 flex items-center justify-center">
                  <AlertTriangle className="w-4 h-4" />
                </div>
              </div>
              <div
                className={`text-3xl font-black font-mono ${
                  summary.pastDueCount > 0 ? 'text-rose-400' : 'text-emerald-400'
                }`}
              >
                {summary.pastDueCount}
              </div>
              <p className="text-[11px] text-zinc-400">
                {summary.pastDueCount > 0
                  ? 'Tocá para filtrar cuentas con deuda'
                  : 'Todos los negocios están al día'}
              </p>
            </button>
          </div>
        )}

        {/* Filter & Search Bar */}
        <div className="bg-[#18181B] border border-zinc-800 rounded-3xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
            {[
              { id: 'all', label: 'Todos' },
              { id: 'active', label: 'Activos' },
              { id: 'trial', label: 'En prueba' },
              { id: 'paused', label: 'Pausados' },
              { id: 'suspended', label: 'Suspendidos' },
              { id: 'debt', label: 'Con deuda' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id as any)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex-shrink-0 ${
                  statusFilter === tab.id
                    ? 'bg-accent text-black shadow-md shadow-accent/20'
                    : 'bg-zinc-900 text-zinc-400 hover:text-white border border-zinc-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="relative flex items-center flex-1 sm:w-64">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar negocio, slug o mail..."
                className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-accent"
              />
              <Search className="w-4 h-4 text-zinc-500 absolute left-3 pointer-events-none" />
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-300 focus:outline-none focus:border-accent"
            >
              <option value="recent">Orden: Más recientes</option>
              <option value="revenue">Orden: Mayor facturación</option>
              <option value="orders">Orden: Más pedidos</option>
              <option value="expiry">Orden: Próximo vencimiento</option>
            </select>
          </div>
        </div>

        {/* Businesses List */}
        <div className="space-y-3">
          {visibleBusinesses.length === 0 ? (
            <div className="bg-[#18181B] border border-dashed border-zinc-800 rounded-3xl py-14 text-center px-4">
              <Store className="w-8 h-8 text-zinc-600 mx-auto mb-2" />
              <p className="text-sm font-bold text-white">No se encontraron negocios</p>
              <p className="text-xs text-zinc-500 mt-1">
                Probá cambiando los filtros o el texto de búsqueda.
              </p>
            </div>
          ) : (
            visibleBusinesses.map((biz) => {
              const isBusy = actionLoadingId === biz.id;
              const isExpired =
                biz.subscription_ends_at &&
                new Date(biz.subscription_ends_at).getTime() < Date.now();

              const statusBadge =
                biz.status === 'active'
                  ? { label: 'Activo', cls: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' }
                  : biz.status === 'trial'
                  ? { label: 'Prueba', cls: 'bg-sky-500/10 text-sky-400 border-sky-500/20' }
                  : biz.status === 'paused'
                  ? { label: 'Pausado', cls: 'bg-amber-500/10 text-amber-400 border-amber-500/20' }
                  : { label: 'Suspendido', cls: 'bg-rose-500/10 text-rose-400 border-rose-500/20' };

              const paymentBadge =
                biz.payment_status === 'paid'
                  ? { label: 'Al día', cls: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' }
                  : biz.payment_status === 'past_due'
                  ? { label: 'Vencido', cls: 'bg-rose-500/10 text-rose-400 border-rose-500/20' }
                  : { label: 'Impago', cls: 'bg-amber-500/10 text-amber-400 border-amber-500/20' };

              return (
                <div
                  key={biz.id}
                  className={`bg-[#18181B] border rounded-3xl p-5 shadow-xl transition ${
                    biz.status === 'suspended'
                      ? 'border-rose-900/50'
                      : biz.status === 'paused'
                      ? 'border-amber-900/50'
                      : 'border-zinc-800 hover:border-zinc-700'
                  }`}
                >
                  <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-5">
                    {/* Left: Identity & Owner */}
                    <div className="flex items-start gap-3.5 min-w-0 xl:w-[28%]">
                      <div
                        className="w-12 h-12 rounded-2xl flex items-center justify-center font-black text-black text-lg flex-shrink-0 shadow-inner"
                        style={{ backgroundColor: biz.accent_color || '#FACC15' }}
                      >
                        {biz.name.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-bold text-white text-sm truncate">{biz.name}</h3>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusBadge.cls}`}>
                            {statusBadge.label}
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${paymentBadge.cls}`}>
                            {paymentBadge.label}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 text-xs">
                          <a
                            href={`/${biz.slug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-mono text-accent hover:underline inline-flex items-center gap-1"
                          >
                            <span>/{biz.slug}</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                          <span className="text-zinc-600">·</span>
                          <span className="text-[11px] text-zinc-500">
                            Alta: {formatShortDate(biz.created_at)}
                          </span>
                        </div>

                        <p className="text-[11px] text-zinc-400 truncate font-mono">
                          {biz.owner_email || 'Sin dueño vinculado (Demo)'}
                        </p>
                      </div>
                    </div>

                    {/* Center: Real Performance Metrics */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 flex-1 bg-zinc-900/60 border border-zinc-800/70 rounded-2xl p-3">
                      <div>
                        <span className="text-[10px] uppercase tracking-wider text-zinc-500 block">
                          Facturación
                        </span>
                        <span className="text-sm font-black font-mono text-emerald-400 block">
                          {formatCurrency(biz.metrics.total_revenue)}
                        </span>
                        <span className="text-[10px] text-zinc-500">
                          30d: {formatCurrency(biz.metrics.revenue_30d)}
                        </span>
                      </div>

                      <div>
                        <span className="text-[10px] uppercase tracking-wider text-zinc-500 block">
                          Pedidos
                        </span>
                        <span className="text-sm font-black font-mono text-white block">
                          {biz.metrics.total_orders}{' '}
                          <span className="text-[10px] font-normal text-zinc-400">
                            ({biz.metrics.orders_7d} / 7d)
                          </span>
                        </span>
                        <span className="text-[10px] text-zinc-500">
                          Ticket: {formatCurrency(biz.metrics.avg_ticket)}
                        </span>
                      </div>

                      <div>
                        <span className="text-[10px] uppercase tracking-wider text-zinc-500 block">
                          Estructura
                        </span>
                        <div className="flex items-center gap-2 text-xs text-zinc-200 font-semibold mt-0.5">
                          <span className="inline-flex items-center gap-0.5" title="Sucursales">
                            <MapPin className="w-3 h-3 text-accent" />
                            {biz.metrics.branches_count}
                          </span>
                          <span className="inline-flex items-center gap-0.5" title="Productos">
                            <Package className="w-3 h-3 text-sky-400" />
                            {biz.metrics.products_count}
                          </span>
                          <span className="inline-flex items-center gap-0.5" title="Equipo staff/delivery">
                            <Users className="w-3 h-3 text-emerald-400" />
                            {biz.metrics.staff_count}
                          </span>
                        </div>
                        <span className="text-[10px] text-zinc-500 flex items-center gap-1 mt-0.5">
                          <Clock className="w-2.5 h-2.5" />
                          {formatRelativeTime(biz.metrics.last_order_at)}
                        </span>
                      </div>

                      <div>
                        <span className="text-[10px] uppercase tracking-wider text-zinc-500 block">
                          Vencimiento
                        </span>
                        <span
                          className={`text-xs font-bold block mt-0.5 ${
                            isExpired ? 'text-rose-400' : 'text-zinc-200'
                          }`}
                        >
                          {formatShortDate(biz.subscription_ends_at)}
                        </span>
                        <span className="text-[10px] text-zinc-500">
                          {isExpired ? 'Plan vencido' : 'Vigente'}
                        </span>
                      </div>
                    </div>

                    {/* Right: SaaS Owner Actions */}
                    <div className="flex flex-wrap items-center justify-end gap-1.5 flex-shrink-0">
                      {biz.status !== 'active' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleQuickActivate(biz)}
                          title="Activar / Reactivar negocio"
                          className="px-3 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-400 text-xs font-bold flex items-center gap-1.5 transition disabled:opacity-50"
                        >
                          {isBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <PlayCircle className="w-3.5 h-3.5" />
                          )}
                          <span>Activar</span>
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setBillingTarget(biz);
                          setBillingPaymentStatus(biz.payment_status);
                          setBillingExtendDays(30);
                        }}
                        title="Gestionar pagos y suscripción"
                        className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold flex items-center gap-1.5 transition"
                      >
                        <CreditCard className="w-3.5 h-3.5 text-accent" />
                        <span>Plan</span>
                      </button>

                      {biz.status !== 'paused' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            setSuspendTarget(biz);
                            setSuspendMode('paused');
                            setSuspendReason('Pausa administrativa temporal');
                            setMarkAsPastDue(false);
                            setNotifyOwnerEmail(true);
                          }}
                          title="Pausar tienda temporalmente"
                          className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-amber-500/20 text-zinc-300 hover:text-amber-400 text-xs font-semibold flex items-center gap-1.5 transition"
                        >
                          <PauseCircle className="w-3.5 h-3.5" />
                          <span>Pausar</span>
                        </button>
                      )}

                      {biz.status !== 'suspended' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            setSuspendTarget(biz);
                            setSuspendMode('suspended');
                            setSuspendReason('Falta de pago de la suscripción mensual');
                            setMarkAsPastDue(true);
                            setNotifyOwnerEmail(true);
                          }}
                          title="Suspender por falta de pago u otro motivo"
                          className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-rose-500/20 text-zinc-300 hover:text-rose-400 text-xs font-semibold flex items-center gap-1.5 transition"
                        >
                          <Ban className="w-3.5 h-3.5" />
                          <span>Suspender</span>
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setDeleteTarget(biz);
                          setDeleteConfirmSlug('');
                        }}
                        title="Eliminar negocio definitivamente"
                        aria-label="Eliminar negocio"
                        className="p-2 rounded-xl bg-zinc-900 hover:bg-rose-600/20 border border-zinc-800 hover:border-rose-500/40 text-zinc-500 hover:text-rose-400 transition"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </main>

      {/* Modal: Suspend or Pause Business */}
      {suspendTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <form
            onSubmit={handleConfirmSuspendOrPause}
            className="bg-[#18181B] border border-zinc-800 w-full max-w-md rounded-3xl p-6 shadow-2xl space-y-5"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div
                  className={`w-10 h-10 rounded-2xl flex items-center justify-center border ${
                    suspendMode === 'suspended'
                      ? 'bg-rose-500/10 border-rose-500/20 text-rose-400'
                      : 'bg-amber-500/10 border-amber-500/20 text-amber-400'
                  }`}
                >
                  {suspendMode === 'suspended' ? (
                    <Ban className="w-5 h-5" />
                  ) : (
                    <PauseCircle className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">
                    {suspendMode === 'suspended' ? 'Suspender Negocio' : 'Pausar Negocio'}
                  </h3>
                  <p className="text-xs text-zinc-400">
                    {suspendTarget.name} (/{suspendTarget.slug})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSuspendTarget(null)}
                className="p-1.5 rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold text-zinc-300 block">Motivo</label>
              <div className="flex flex-wrap gap-1.5">
                {[
                  'Falta de pago de la suscripción mensual',
                  'Fin del período de prueba',
                  'Solicitud del dueño',
                  'Incumplimiento de términos',
                ].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setSuspendReason(preset)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] border transition ${
                      suspendReason === preset
                        ? 'bg-accent/15 border-accent text-accent font-semibold'
                        : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
              <textarea
                rows={2}
                value={suspendReason}
                onChange={(e) => setSuspendReason(e.target.value)}
                placeholder="Escribí el motivo..."
                className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-accent"
              />
            </div>

            <div className="space-y-2.5">
              {suspendMode === 'suspended' && (
                <label className="flex items-center gap-2.5 text-xs text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={markAsPastDue}
                    onChange={(e) => setMarkAsPastDue(e.target.checked)}
                    className="rounded accent-yellow-400"
                  />
                  <span>Marcar estado de pago como Vencido (Mora)</span>
                </label>
              )}

              {suspendTarget.owner_email && (
                <label className="flex items-center gap-2.5 text-xs text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={notifyOwnerEmail}
                    onChange={(e) => setNotifyOwnerEmail(e.target.checked)}
                    className="rounded accent-yellow-400"
                  />
                  <span>
                    Enviar aviso por correo a{' '}
                    <strong className="text-white font-mono">{suspendTarget.owner_email}</strong>
                  </span>
                </label>
              )}
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setSuspendTarget(null)}
                className="px-4 py-2 text-xs text-zinc-400 hover:text-white"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={actionLoadingId === suspendTarget.id}
                className={`px-5 py-2.5 font-bold text-xs rounded-xl transition flex items-center gap-1.5 ${
                  suspendMode === 'suspended'
                    ? 'bg-rose-600 hover:bg-rose-700 text-white'
                    : 'bg-amber-500 hover:bg-amber-600 text-black'
                }`}
              >
                {actionLoadingId === suspendTarget.id ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : null}
                <span>
                  {suspendMode === 'suspended' ? 'Confirmar Suspensión' : 'Confirmar Pausa'}
                </span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Plan & Payment Status */}
      {billingTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <form
            onSubmit={handleConfirmBilling}
            className="bg-[#18181B] border border-zinc-800 w-full max-w-md rounded-3xl p-6 shadow-2xl space-y-5"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-accent/10 border border-accent/20 text-accent flex items-center justify-center">
                  <CalendarPlus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">Plan y Pagos</h3>
                  <p className="text-xs text-zinc-400">{billingTarget.name}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setBillingTarget(null)}
                className="p-1.5 rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold text-zinc-300 block">Estado de Pago</label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'paid', label: 'Al día' },
                    { id: 'unpaid', label: 'Impago' },
                    { id: 'past_due', label: 'Vencido' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setBillingPaymentStatus(opt.id)}
                    className={`py-2 rounded-xl text-xs font-bold border transition ${
                      billingPaymentStatus === opt.id
                        ? 'bg-accent text-black border-accent'
                        : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold text-zinc-300 block">
                Extender suscripción (vencimiento actual:{' '}
                <span className="text-white">{formatShortDate(billingTarget.subscription_ends_at)}</span>)
              </label>
              <div className="grid grid-cols-4 gap-2">
                {[0, 15, 30, 90].map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => setBillingExtendDays(days)}
                    className={`py-2 rounded-xl text-xs font-bold border transition ${
                      billingExtendDays === days
                        ? 'bg-emerald-500/20 border-emerald-500 text-emerald-400'
                        : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white'
                    }`}
                  >
                    {days === 0 ? 'Sin cambio' : `+${days} días`}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setBillingTarget(null)}
                className="px-4 py-2 text-xs text-zinc-400 hover:text-white"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={actionLoadingId === billingTarget.id}
                className="px-5 py-2.5 bg-accent hover:bg-accent-hover text-black font-bold text-xs rounded-xl transition flex items-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Guardar Cambios</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Permanent Delete Business */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-[#18181B] border border-rose-900/60 w-full max-w-md rounded-3xl p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-400 flex items-center justify-center">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">Eliminar Negocio</h3>
                  <p className="text-xs text-rose-400 font-semibold">
                    Acción irreversible · Borra todos los datos
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="p-1.5 rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-rose-500/10 border border-rose-500/20 rounded-2xl p-4 text-xs text-rose-200 leading-relaxed">
              Se eliminarán definitivamente <strong className="text-white">{deleteTarget.name}</strong>,
              sus <strong>{deleteTarget.metrics.branches_count}</strong> sucursales,{' '}
              <strong>{deleteTarget.metrics.products_count}</strong> productos,{' '}
              <strong>{deleteTarget.metrics.total_orders}</strong> pedidos y todo su equipo.
            </div>

            <div className="space-y-1.5">
              <label className="text-xs text-zinc-400 block">
                Escribí <strong className="text-white font-mono">{deleteTarget.slug}</strong> para
                confirmar:
              </label>
              <input
                type="text"
                value={deleteConfirmSlug}
                onChange={(e) => setDeleteConfirmSlug(e.target.value)}
                placeholder={deleteTarget.slug}
                className="w-full bg-zinc-900 border border-zinc-700 focus:border-rose-500 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 text-xs text-zinc-400 hover:text-white"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={
                  deleteConfirmSlug.trim() !== deleteTarget.slug ||
                  actionLoadingId === deleteTarget.id
                }
                onClick={handleConfirmDelete}
                className="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white font-bold text-xs rounded-xl transition flex items-center gap-1.5"
              >
                {actionLoadingId === deleteTarget.id ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Trash2 className="w-3.5 h-3.5" />
                )}
                <span>Eliminar por completo</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
