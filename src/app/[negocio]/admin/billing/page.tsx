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
  PhoneCall,
  MessageCircle,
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
        <div className="bg-gradient-to-r from-zinc-900 via-[#18181B] to-zinc-900 border border-zinc-800 rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <MessageCircle className="w-4 h-4 text-emerald-400" />
              <span>Contactar con Mankerz Studio</span>
            </h3>
            <p className="text-xs text-zinc-400 max-w-xl">
              ¿Necesitás agregar más sucursales, cambiar de plan o resolver dudas sobre tu facturación? Hablá directo con nuestro equipo por WhatsApp.
            </p>
            <div className="flex items-center gap-2 pt-1 text-xs text-zinc-300">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>WhatsApp de soporte oficial: <strong className="text-white font-mono">+54 11 73858332</strong></span>
            </div>
          </div>

          <a
            href="https://wa.me/5491173858332?text=Hola%20Mankerz%20Studio,%20quiero%20consultar%20sobre%20mi%20plan%20y%20suscripci%C3%B3n%20en%20Mankerz%20Eats"
            target="_blank"
            rel="noopener noreferrer"
            className="px-5 py-3 bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold text-xs rounded-2xl transition shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-2 flex-shrink-0 text-center"
          >
            <PhoneCall className="w-4 h-4" />
            <span>Chatear por WhatsApp</span>
          </a>
        </div>
      </main>
    </div>
  );
}
