'use client';

import React, { useState, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ChefHat, Bike, Shield, Lock, Mail, ArrowRight, AlertCircle } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = searchParams.get('next');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'owner' | 'staff' | 'driver'>('owner');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Quick Demo Login fill helper
  const handleQuickFill = (selectedRole: 'owner' | 'staff' | 'driver') => {
    setRole(selectedRole);
    if (selectedRole === 'owner') {
      setEmail('owner@mankerz.xyz');
      setPassword('mankerz123');
    } else if (selectedRole === 'staff') {
      setEmail('cocina@mankerz.xyz');
      setPassword('mankerz123');
    } else {
      setEmail('cadete@mankerz.xyz');
      setPassword('mankerz123');
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);

    try {
      // 1. Authenticate and resolve business via API route
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, role }),
      });

      const result = await res.json();

      if (!res.ok || result.error) {
        throw new Error(result.error || 'Credenciales inválidas.');
      }

      // 2. Also establish Supabase client-side session so cookies are set in browser
      const supabase = createClient();
      await supabase.auth.signInWithPassword({
        email,
        password,
      });

      // 3. Store active slug in localStorage
      const destinationSlug = result.slug || 'mankerz-burger';
      if (typeof window !== 'undefined') {
        localStorage.setItem('mankerz_user_business_slug', destinationSlug);
      }

      // 4. Role-based destination redirect
      if (nextUrl) {
        router.push(nextUrl);
      } else {
        const targetRole = role || result.role || 'owner';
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
            onClick={() => handleQuickFill('owner')}
            className={`py-2 px-2.5 rounded-xl text-xs font-semibold border transition flex flex-col items-center gap-1 ${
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
            onClick={() => handleQuickFill('staff')}
            className={`py-2 px-2.5 rounded-xl text-xs font-semibold border transition flex flex-col items-center gap-1 ${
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
            onClick={() => handleQuickFill('driver')}
            className={`py-2 px-2.5 rounded-xl text-xs font-semibold border transition flex flex-col items-center gap-1 ${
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

      <form onSubmit={handleLogin} className="space-y-4">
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
