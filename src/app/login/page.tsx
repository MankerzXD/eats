'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ChefHat,
  Bike,
  Shield,
  Lock,
  Mail,
  ArrowRight,
  AlertCircle,
  KeyRound,
  CheckCircle2,
  RefreshCw,
  ArrowLeft,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

interface OtpMetadata {
  businessName: string;
  slug: string;
  role: 'owner' | 'staff' | 'driver';
  branchId: string | null;
  otpLength: number;
}

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = searchParams.get('next');
  const errorParam = searchParams.get('error');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'owner' | 'staff' | 'driver'>('owner');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(
    errorParam === 'unauthorized'
      ? 'No tenés permisos para acceder a ese panel. Iniciá sesión con una cuenta autorizada.'
      : null
  );

  // OTP flow state (used for Cocina / Cadete)
  const [otpStep, setOtpStep] = useState<'email' | 'code'>('email');
  const [otpCode, setOtpCode] = useState('');
  const [otpMeta, setOtpMeta] = useState<OtpMetadata | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);

  const isOtpRole = role === 'staff' || role === 'driver';

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const handleSelectRole = (selectedRole: 'owner' | 'staff' | 'driver') => {
    setRole(selectedRole);
    setErrorMsg(null);
    setOtpStep('email');
    setOtpCode('');
    setOtpMeta(null);
  };

  // Owner password login
  const handleOwnerLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, role: 'owner' }),
      });

      const result = await res.json();

      if (!res.ok || result.error) {
        throw new Error(result.error || 'Credenciales inválidas.');
      }

      const supabase = createClient();
      await supabase.auth.signInWithPassword({
        email,
        password,
      });

      const destinationSlug = result.slug || 'mankerz-burger';
      if (typeof window !== 'undefined') {
        localStorage.setItem('mankerz_user_business_slug', destinationSlug);
      }

      if (nextUrl) {
        router.push(nextUrl);
      } else if (result.redirectTo) {
        router.push(result.redirectTo);
      } else {
        const targetRole = result.role || 'owner';
        if (targetRole === 'owner') {
          router.push(`/${destinationSlug}/admin`);
        } else if (targetRole === 'staff') {
          router.push(`/${destinationSlug}/staff`);
        } else {
          router.push(`/${destinationSlug}/delivery`);
        }
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al iniciar sesión');
    } finally {
      setLoading(false);
    }
  };

  // Step 1 of OTP login: Send OTP via Resend
  const handleSendOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) return;

    setLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/auth/otp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, role }),
      });

      const result = await res.json();

      if (!res.ok || result.error) {
        throw new Error(result.error || 'No se pudo enviar el código OTP.');
      }

      setOtpMeta({
        businessName: result.businessName,
        slug: result.slug,
        role: result.role,
        branchId: result.branchId || null,
        otpLength: result.otpLength || 8,
      });
      setOtpStep('code');
      setOtpCode('');
      setResendCooldown(30);
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al enviar el código.');
    } finally {
      setLoading(false);
    }
  };

  // Step 2 of OTP login: Verify OTP with Supabase Auth
  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    const cleanCode = otpCode.replace(/\s+/g, '').trim();

    if (!cleanCode) return;

    setLoading(true);
    setErrorMsg(null);

    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.verifyOtp({
        email: cleanEmail,
        token: cleanCode,
        type: 'email',
      });

      if (error || !data?.session) {
        throw new Error(
          'Código incorrecto o expirado. Revisá el último correo o solicitá uno nuevo.'
        );
      }

      const destinationSlug = otpMeta?.slug || 'mankerz-burger';
      const targetRole = otpMeta?.role || role;
      const branchQuery = otpMeta?.branchId ? `?branch=${otpMeta.branchId}` : '';

      if (typeof window !== 'undefined') {
        localStorage.setItem('mankerz_user_business_slug', destinationSlug);
      }

      if (nextUrl) {
        router.push(nextUrl);
      } else if (targetRole === 'driver') {
        router.push(`/${destinationSlug}/delivery${branchQuery}`);
      } else if (targetRole === 'staff') {
        router.push(`/${destinationSlug}/staff${branchQuery}`);
      } else {
        router.push(`/${destinationSlug}/admin`);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al verificar el código.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md bg-[#18181B] border border-zinc-800 rounded-3xl p-8 shadow-2xl relative overflow-hidden">
      {/* Decorative Glow */}
      <div className="absolute -top-20 -right-20 w-44 h-44 bg-accent/10 rounded-full blur-3xl pointer-events-none" />

      <div className="text-center mb-6">
        <span className="w-12 h-12 rounded-2xl bg-accent text-black font-black flex items-center justify-center text-xl mx-auto mb-3 shadow-lg shadow-accent/20">
          M
        </span>
        <h1 className="text-2xl font-black text-white tracking-tight">Iniciar Sesión</h1>
        <p className="text-xs text-zinc-400 mt-1">Acceso a paneles de gestión de Mankerz Eats</p>
      </div>

      {errorMsg && (
        <div className="mb-4 p-3 bg-red-950/60 border border-red-500/40 rounded-2xl text-xs text-red-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Role Selector */}
      <div className="mb-5 space-y-1.5">
        <label className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider block">
          Ingresar como
        </label>
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => handleSelectRole('owner')}
            className={`py-2.5 px-2.5 rounded-xl text-xs font-semibold border transition flex flex-col items-center gap-1 ${
              role === 'owner'
                ? 'bg-accent/10 border-accent text-accent'
                : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white'
            }`}
          >
            <Shield className="w-3.5 h-3.5" />
            <span>Dueño</span>
          </button>
          <button
            type="button"
            onClick={() => handleSelectRole('staff')}
            className={`py-2.5 px-2.5 rounded-xl text-xs font-semibold border transition flex flex-col items-center gap-1 ${
              role === 'staff'
                ? 'bg-blue-500/10 border-blue-500 text-blue-400'
                : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white'
            }`}
          >
            <ChefHat className="w-3.5 h-3.5" />
            <span>Cocina</span>
          </button>
          <button
            type="button"
            onClick={() => handleSelectRole('driver')}
            className={`py-2.5 px-2.5 rounded-xl text-xs font-semibold border transition flex flex-col items-center gap-1 ${
              role === 'driver'
                ? 'bg-yellow-500/10 border-yellow-500 text-yellow-400'
                : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white'
            }`}
          >
            <Bike className="w-3.5 h-3.5" />
            <span>Cadete</span>
          </button>
        </div>
      </div>

      {/* OWNER: Email + Password */}
      {!isOtpRole ? (
        <form onSubmit={handleOwnerLogin} className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-zinc-300 block mb-1">
              Correo Electrónico
            </label>
            <div className="relative flex items-center">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tu@negocio.com"
                className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-9 pr-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-accent"
              />
              <Mail className="w-4 h-4 text-zinc-500 absolute left-3 pointer-events-none" />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-zinc-300 block mb-1">
              Contraseña
            </label>
            <div className="relative flex items-center">
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-9 pr-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-accent"
              />
              <Lock className="w-4 h-4 text-zinc-500 absolute left-3 pointer-events-none" />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 px-4 bg-accent hover:bg-accent-hover text-black font-extrabold text-sm rounded-2xl transition duration-150 shadow-lg shadow-accent/20 flex items-center justify-center gap-2 mt-2 disabled:opacity-50"
          >
            <span>{loading ? 'Ingresando...' : 'Ingresar al Panel'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      ) : otpStep === 'email' ? (
        /* STAFF / DRIVER STEP 1: Enter Email to receive OTP */
        <form onSubmit={handleSendOtp} className="space-y-4">
          <div className="p-3 bg-zinc-900/90 border border-zinc-800 rounded-2xl text-[11px] text-zinc-400 flex items-start gap-2.5 leading-relaxed">
            <KeyRound className="w-4 h-4 text-accent flex-shrink-0 mt-0.5" />
            <span>
              <strong className="text-zinc-200">Acceso con Código OTP:</strong> Ingresá el correo que registró el dueño del local y te enviaremos un código temporal al instante.
            </span>
          </div>

          <div>
            <label className="text-xs font-semibold text-zinc-300 block mb-1">
              Tu Correo Electrónico
            </label>
            <div className="relative flex items-center">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="empleado@correo.com"
                className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-9 pr-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-accent"
              />
              <Mail className="w-4 h-4 text-zinc-500 absolute left-3 pointer-events-none" />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 px-4 bg-accent hover:bg-accent-hover text-black font-extrabold text-sm rounded-2xl transition duration-150 shadow-lg shadow-accent/20 flex items-center justify-center gap-2 mt-2 disabled:opacity-50"
          >
            <span>{loading ? 'Enviando código...' : 'Enviar Código OTP'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      ) : (
        /* STAFF / DRIVER STEP 2: Verify OTP code */
        <form onSubmit={handleVerifyOtp} className="space-y-4">
          <div className="p-3.5 bg-emerald-950/40 border border-emerald-500/30 rounded-2xl text-xs text-emerald-300 space-y-1">
            <div className="flex items-center gap-2 font-bold">
              <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
              <span>¡Código enviado a tu correo!</span>
            </div>
            <p className="text-[11px] text-emerald-200/80 pl-6">
              Revisá <strong className="text-white">{email}</strong>
              {otpMeta?.businessName ? (
                <>
                  {' '}para ingresar a <strong className="text-white">{otpMeta.businessName}</strong>
                </>
              ) : null}
              .
            </p>
          </div>

          <div>
            <label className="text-xs font-semibold text-zinc-300 block mb-1.5">
              Ingresá el Código OTP ({otpMeta?.otpLength || 8} dígitos)
            </label>
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              required
              autoFocus
              maxLength={otpMeta?.otpLength || 8}
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value.replace(/[^0-9]/g, ''))}
              placeholder={'•'.repeat(otpMeta?.otpLength || 8)}
              className="w-full bg-zinc-900 border border-zinc-700 focus:border-accent rounded-2xl px-4 py-3.5 text-center text-2xl font-mono font-black tracking-[0.35em] text-accent focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading || otpCode.length < 6}
            className="w-full py-3.5 px-4 bg-accent hover:bg-accent-hover text-black font-extrabold text-sm rounded-2xl transition duration-150 shadow-lg shadow-accent/20 flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <span>{loading ? 'Verificando...' : 'Verificar e Ingresar'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <div className="flex items-center justify-between pt-1 text-[11px]">
            <button
              type="button"
              onClick={() => {
                setOtpStep('email');
                setOtpCode('');
                setErrorMsg(null);
              }}
              className="text-zinc-400 hover:text-white flex items-center gap-1 transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Cambiar correo
            </button>

            <button
              type="button"
              disabled={loading || resendCooldown > 0}
              onClick={() => handleSendOtp()}
              className="text-accent hover:underline flex items-center gap-1 disabled:opacity-50 disabled:no-underline transition font-semibold"
            >
              <RefreshCw className="w-3 h-3" />
              {resendCooldown > 0 ? `Reenviar en ${resendCooldown}s` : 'Reenviar código'}
            </button>
          </div>
        </form>
      )}

      <div className="mt-6 text-center text-xs text-zinc-500">
        ¿Aún no registraste tu restaurante?{' '}
        <Link href="/signup" className="text-accent hover:underline font-semibold">
          Registrar nuevo negocio
        </Link>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-screen bg-[#09090B] flex items-center justify-center p-4">
      <Suspense fallback={<div className="text-zinc-500 text-xs">Cargando...</div>}>
        <LoginFormContent />
      </Suspense>
    </div>
  );
}
