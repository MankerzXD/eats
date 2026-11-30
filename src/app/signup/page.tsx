'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Store, Mail, Lock, ArrowRight, AlertCircle, Sparkles } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

export default function SignupPage() {
  const router = useRouter();

  const [businessName, setBusinessName] = useState('');
  const [slug, setSlug] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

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
      // 1. Call server API route with service role to create user without email barrier and insert business
      const res = await fetch('/api/auth/register-business', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessName,
          slug,
          email,
          password,
        }),
      });

      const result = await res.json();
      if (!res.ok || result.error) {
        throw new Error(result.error || 'Error al registrar el negocio.');
      }

      // 2. Also establish Supabase client-side session so cookies are set in browser
      const supabase = createClient();
      await supabase.auth.signInWithPassword({
        email,
        password,
      });

      const newBizSlug = result.slug || slug || 'mi-negocio';
      if (typeof window !== 'undefined') {
        localStorage.setItem('mankerz_user_business_slug', newBizSlug);
      }

      // 3. Redirect directly to admin
      router.push(`/${newBizSlug}/admin`);
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al registrar el negocio. Verificá los datos.');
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
          <p className="text-xs text-zinc-400 mt-1">14 días de prueba gratis. Sin tarjeta.</p>
        </div>

        {errorMsg && (
          <div className="mb-4 p-3 bg-red-950/60 border border-red-500/40 rounded-2xl text-xs text-red-300 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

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
            <span>{loading ? 'Creando cuenta...' : 'Comenzar Ahora'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="mt-6 text-center text-xs text-zinc-500">
          ¿Ya tienes cuenta?{' '}
          <Link href="/login" className="text-accent hover:underline font-semibold">
            Iniciar sesión
          </Link>
        </div>
      </div>
    </div>
  );
}
