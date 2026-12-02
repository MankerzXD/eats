import React from 'react';
import Link from 'next/link';
import { AlertTriangle, PhoneCall, ShieldAlert, Mail, PauseCircle } from 'lucide-react';

interface SuspendedPageProps {
  params: Promise<{ negocio: string }>;
  searchParams: Promise<{ status?: string }>;
}

export default async function SuspendedPage({ params, searchParams }: SuspendedPageProps) {
  const { negocio } = await params;
  const { status } = await searchParams;
  const isPaused = status === 'paused';

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100 flex items-center justify-center p-4">
      <div
        className={`w-full max-w-md bg-[#18181B] border rounded-3xl p-8 text-center shadow-2xl relative overflow-hidden backdrop-blur-md ${
          isPaused ? 'border-amber-500/30' : 'border-red-900/40'
        }`}
      >
        {/* Glow accent */}
        <div
          className={`absolute -top-24 -left-24 w-48 h-48 rounded-full blur-3xl pointer-events-none ${
            isPaused ? 'bg-amber-500/15' : 'bg-red-600/20'
          }`}
        />
        <div className="absolute -bottom-24 -right-24 w-48 h-48 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

        <div
          className={`w-20 h-20 mx-auto mb-6 rounded-2xl border flex items-center justify-center shadow-inner ${
            isPaused
              ? 'bg-amber-950/50 border-amber-500/30 text-amber-400'
              : 'bg-red-950/60 border-red-500/30 text-red-500'
          }`}
        >
          {isPaused ? (
            <PauseCircle className="w-10 h-10" />
          ) : (
            <ShieldAlert className="w-10 h-10 animate-pulse" />
          )}
        </div>

        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border mb-3 ${
            isPaused
              ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
              : 'bg-red-500/10 text-red-400 border-red-500/20'
          }`}
        >
          <AlertTriangle className="w-3.5 h-3.5" />
          {isPaused ? 'Tienda Pausada' : 'Servicio Interrumpido'}
        </span>

        <h1 className="text-2xl font-bold tracking-tight text-white mb-2">
          {isPaused ? 'Negocio Pausado Temporalmente' : 'Cuenta Suspendida'}
        </h1>

        <p className="text-zinc-400 text-sm mb-6 leading-relaxed">
          {isPaused ? (
            <>
              La tienda digital y los pedidos de{' '}
              <span className="font-semibold text-zinc-200">@{negocio}</span> se encuentran
              pausados momentáneamente. Volvé a intentar en breve.
            </>
          ) : (
            <>
              El acceso a la tienda y los paneles de{' '}
              <span className="font-semibold text-zinc-200">@{negocio}</span> se encuentra
              temporalmente deshabilitado por falta de regularización del plan de suscripción.
            </>
          )}
        </p>

        <div className="bg-zinc-900/80 border border-zinc-800 rounded-2xl p-4 text-xs text-zinc-400 mb-6 text-left space-y-1.5">
          <div className="flex justify-between">
            <span>Estado:</span>
            <span className={isPaused ? 'text-amber-400 font-medium' : 'text-red-400 font-medium'}>
              {isPaused ? 'Pausado por administración' : 'Suspendido / Pendiente de pago'}
            </span>
          </div>
          {!isPaused && (
            <div className="flex justify-between">
              <span>Período de gracia:</span>
              <span className="text-zinc-300">Expirado</span>
            </div>
          )}
          <div className="flex justify-between">
            <span>Datos y catálogo:</span>
            <span className="text-emerald-400">Resguardados de forma segura</span>
          </div>
        </div>

        <div className="space-y-3">
          <a
            href={`https://wa.me/5491173858332?text=Hola%20Mankerz%20Studio,%20necesito%20reactivar%20mi%20cuenta%20${encodeURIComponent(negocio)}%20en%20Mankerz%20Eats`}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full flex items-center justify-center gap-2 py-3.5 px-4 bg-accent hover:bg-accent-hover text-black font-semibold rounded-2xl transition duration-200 shadow-lg shadow-accent/20"
          >
            <PhoneCall className="w-4 h-4" />
            Contactar Soporte Mankerz Studio (+54 11 73858332)
          </a>

          <a
            href="mailto:soporte@mankerz.xyz?subject=Reactivacion%20de%20Cuenta"
            className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-zinc-800/80 hover:bg-zinc-800 text-zinc-300 text-sm font-medium rounded-2xl transition duration-200 border border-zinc-700/50"
          >
            <Mail className="w-4 h-4" />
            Enviar email a soporte@mankerz.xyz
          </a>

          <Link
            href="/"
            className="inline-block pt-2 text-xs text-zinc-500 hover:text-zinc-400 transition"
          >
            Volver a la página principal de Mankerz Eats
          </Link>
        </div>
      </div>
    </div>
  );
}
