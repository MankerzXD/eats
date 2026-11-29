import React from 'react';
import Link from 'next/link';
import {
  Receipt,
  CheckCircle2,
  AlertTriangle,
  Clock,
  CreditCard,
  ShieldCheck,
  ChevronLeft,
} from 'lucide-react';
import AdminNav from '@/components/admin/AdminNav';
import { MOCK_BUSINESS } from '@/lib/mockData';
import { formatDate } from '@/lib/utils/format';

interface BillingPageProps {
  params: Promise<{ negocio: string }>;
}

export default async function BillingPage({ params }: BillingPageProps) {
  const { negocio } = await params;
  const business = MOCK_BUSINESS;

  // Calculate days remaining
  const subEnd = business.subscription_ends_at
    ? new Date(business.subscription_ends_at).getTime()
    : Date.now() + 14 * 86400000;
  const daysRemaining = Math.max(0, Math.ceil((subEnd - Date.now()) / (1000 * 60 * 60 * 24)));

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100 pb-16">
      <AdminNav negocio={negocio} />

      <main className="max-w-4xl mx-auto px-4 pt-6 space-y-6">
        <Link
          href={`/${negocio}/admin`}
          className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white transition"
        >
          <ChevronLeft className="w-4 h-4" />
          Volver al panel admin
        </Link>

        {/* Plan Header */}
        <div className="bg-[#18181B] border border-zinc-800 rounded-3xl p-6 sm:p-8 shadow-xl relative overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 mb-2">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Plan Profesional Activo
              </span>
              <h1 className="text-2xl font-black text-white">Estado de la Suscripción</h1>
              <p className="text-xs text-zinc-400 mt-1">
                Control de facturación, pasarela y días restantes para tu negocio @{negocio}.
              </p>
            </div>

            <div className="p-4 bg-zinc-900 border border-zinc-800 rounded-2xl text-center sm:text-right">
              <span className="text-[11px] text-zinc-500 uppercase tracking-wider block">
                Días Restantes de Servicio
              </span>
              <span className="text-3xl font-black text-accent font-mono">
                {daysRemaining} días
              </span>
            </div>
          </div>
        </div>

        {/* Subscription details grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-[#18181B] border border-zinc-800 rounded-2xl p-5 space-y-2 shadow-lg">
            <span className="text-[11px] text-zinc-500 font-semibold uppercase block">
              Próximo Vencimiento
            </span>
            <span className="text-base font-bold text-white block">
              {formatDate(business.subscription_ends_at!)}
            </span>
            <p className="text-[11px] text-zinc-400">Renovación automática mensual</p>
          </div>

          <div className="bg-[#18181B] border border-zinc-800 rounded-2xl p-5 space-y-2 shadow-lg">
            <span className="text-[11px] text-zinc-500 font-semibold uppercase block">
              Período de Gracia
            </span>
            <span className="text-base font-bold text-emerald-400 block">+5 días hábiles</span>
            <p className="text-[11px] text-zinc-400">Tus locales siguen operando sin corte inmediato</p>
          </div>

          <div className="bg-[#18181B] border border-zinc-800 rounded-2xl p-5 space-y-2 shadow-lg">
            <span className="text-[11px] text-zinc-500 font-semibold uppercase block">
              Estado de Pago
            </span>
            <span className="text-base font-bold text-white block uppercase">
              {business.payment_status} (Al día)
            </span>
            <p className="text-[11px] text-zinc-400">Sin facturas pendientes</p>
          </div>
        </div>

        {/* Upgrade / Contact Support CTA */}
        <div className="bg-gradient-to-r from-zinc-900 via-[#18181B] to-zinc-900 border border-zinc-800 rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-base font-bold text-white">¿Necesitas agregar más sucursales?</h3>
            <p className="text-xs text-zinc-400">
              El plan Enterprise te permite sucursales ilimitadas y soporte prioritario 24/7.
            </p>
          </div>

          <a
            href="https://wa.me/5491155559999?text=Hola,%20quiero%20mejorar%20mi%20plan%20de%20Mankerz%20Eats"
            target="_blank"
            rel="noopener noreferrer"
            className="px-5 py-2.5 bg-accent hover:bg-accent-hover text-black font-bold text-xs rounded-xl transition shadow-lg shadow-accent/20 flex-shrink-0 text-center"
          >
            Contactar Asesor
          </a>
        </div>
      </main>
    </div>
  );
}
