'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Store,
  Mail,
  ArrowRight,
  AlertCircle,
  KeyRound,
  CheckCircle2,
  ArrowLeft,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

export default function SignupPage() {
  const router = useRouter();

  const [businessName, setBusinessName] = useState('');
  const [slug, setSlug] = useState('');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // OTP verification step
  const [step, setStep] = useState<'form' | 'otp'>('form');
  const [createdSlug, setCreatedSlug] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpLength, setOtpLength] = useState(8);

  // Auto-slug generator from business name
  const handleNameChange = (val: string) => {
    setBusinessName(val);
    const autoSlug = val
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    setSlug(autoSlug);
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/auth/register-business', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessName,
          slug,
          email: email.trim().toLowerCase(),
        }),
      });

      const result = await res.json();
      if (!res.ok || result.error) {
        throw new Error(result.error || 'Error al registrar el negocio.');
      }

      setCreatedSlug(result.slug || slug);
      setOtpLength(result.otpLength || 8);
      setOtpCode('');
      setStep('otp');
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al registrar el negocio. Verificá los datos.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);

    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.verifyOtp({
        email: email.trim().toLowerCase(),
        token: otpCode.replace(/\s+/g, '').trim(),
        type: 'email',
      });

      if (error || !data?.session) {
        throw new Error('Código incorrecto o expirado. Revisá tu correo e intentá nuevamente.');
      }

      const finalSlug = createdSlug || slug || 'mi-negocio';
      if (typeof window !== 'undefined') {
        localStorage.setItem('mankerz_user_business_slug', finalSlug);
      }

      router.push(`/${finalSlug}/admin`);
      router.refresh();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al verificar el código.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#09090B] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#18181B] border border-zinc-800 rounded-3xl p-8 shadow-2xl relative overflow-hidden">
        <div className="text-center mb-6">
          <span className="w-12 h-12 rounded-2xl bg-accent text-black font-black flex items-center justify-center text-xl mx-auto mb-3 shadow-lg shadow-accent/20">
            <Store className="w-6 h-6" />
          </span>
          <h1 className="text-2xl font-black text-white tracking-tight">Crea tu Negocio</h1>
          <p className="text-xs text-zinc-400 mt-1">
            14 días de prueba gratis. Sin tarjeta y sin contraseñas.
          </p>
        </div>

        {errorMsg && (
          <div className="mb-4 p-3 bg-red-950/60 border border-red-500/40 rounded-2xl text-xs text-red-300 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {step === 'form' ? (
          <form onSubmit={handleSignup} className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-zinc-300 block mb-1">
                Nombre de tu Hamburguesería o Restaurante
              </label>
              <input
                type="text"
                required
                value={businessName}
                onChange={(e) => handleNameChange(e.target.value)}
                placeholder="Ej: Smash Burger Club"
                className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-accent"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-zinc-300 block mb-1">
                URL pública de tu tienda (Slug)
              </label>
              <div className="flex items-center bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-400 font-mono">
                <span>eats.mankerz.xyz/</span>
                <input
                  type="text"
                  required
                  value={slug}
                  onChange={(e) => setSlug(e.target.value.toLowerCase())}
                  placeholder="smash-burger"
                  className="bg-transparent text-white focus:outline-none flex-1 ml-0.5"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-zinc-300 block mb-1">
                Correo Electrónico del Administrador
              </label>
              <div className="relative flex items-center">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@smashburger.com"
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-9 pr-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-accent"
                />
                <Mail className="w-4 h-4 text-zinc-500 absolute left-3 pointer-events-none" />
              </div>
            </div>

            <div className="p-3 bg-zinc-900/80 border border-zinc-800 rounded-2xl text-[11px] text-zinc-400 flex items-start gap-2">
              <KeyRound className="w-4 h-4 text-accent flex-shrink-0 mt-0.5" />
              <span>
                Te enviaremos un código OTP a tu correo para validar tu acceso e ingresar directo a tu panel.
              </span>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 px-4 bg-accent hover:bg-accent-hover text-black font-extrabold text-sm rounded-2xl transition duration-150 shadow-lg shadow-accent/20 flex items-center justify-center gap-2 mt-2 disabled:opacity-50"
            >
              <span>{loading ? 'Creando negocio...' : 'Crear Negocio y Enviar Código'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <div className="p-3.5 bg-emerald-950/40 border border-emerald-500/30 rounded-2xl text-xs text-emerald-300 space-y-1">
              <div className="flex items-center gap-2 font-bold">
                <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                <span>¡Negocio creado! Revisá tu correo</span>
              </div>
              <p className="text-[11px] text-emerald-200/80 pl-6">
                Enviamos tu código OTP a <strong className="text-white">{email}</strong>.
              </p>
            </div>

            <div>
              <label className="text-xs font-semibold text-zinc-300 block mb-1.5">
                Ingresá el Código OTP ({otpLength} dígitos)
              </label>
              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                required
                autoFocus
                maxLength={otpLength}
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/[^0-9]/g, ''))}
                placeholder={'•'.repeat(otpLength)}
                className="w-full bg-zinc-900 border border-zinc-700 focus:border-accent rounded-2xl px-4 py-3.5 text-center text-2xl font-mono font-black tracking-[0.35em] text-accent focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading || otpCode.length < 6}
              className="w-full py-3.5 px-4 bg-accent hover:bg-accent-hover text-black font-extrabold text-sm rounded-2xl transition duration-150 shadow-lg shadow-accent/20 flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <span>{loading ? 'Verificando...' : 'Confirmar e Ingresar al Panel'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setStep('form');
                setErrorMsg(null);
              }}
              className="w-full text-xs text-zinc-400 hover:text-white flex items-center justify-center gap-1 transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Volver atrás
            </button>
          </form>
        )}

        <div className="mt-6 text-center text-xs text-zinc-500">
          ¿Ya tenés cuenta?{' '}
          <Link href="/login" className="text-accent hover:underline font-semibold">
            Iniciar sesión con OTP
          </Link>
        </div>
      </div>
    </div>
  );
}
