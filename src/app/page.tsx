import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  ChefHat,
  Bike,
  Sparkles,
  QrCode,
  MapPin,
  ShieldCheck,
  ArrowRight,
  Store,
  Layers,
  Smartphone,
  Coffee,
  Utensils,
} from 'lucide-react';

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100 selection:bg-accent selection:text-black">
      {/* Top Navbar */}
      <header className="border-b border-zinc-800/80 bg-[#09090B]/90 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-2xl bg-accent text-black font-black flex items-center justify-center text-lg shadow-md shadow-accent/20">
              M
            </span>
            <span className="font-extrabold text-white text-lg tracking-tight">
              Mankerz Eats
            </span>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="text-xs font-semibold text-zinc-300 hover:text-white px-3.5 py-2 rounded-xl transition"
            >
              Iniciar Sesión
            </Link>
            <Link
              href="/signup"
              className="text-xs font-bold bg-accent hover:bg-accent-hover text-black px-4 py-2 rounded-xl transition shadow-md shadow-accent/20"
            >
              Empezar Gratis
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-6 pt-16 pb-20 text-center relative overflow-hidden">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[300px] bg-accent/10 rounded-full blur-3xl pointer-events-none" />

        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-zinc-900 border border-zinc-800 text-zinc-300 mb-6">
          <Sparkles className="w-3.5 h-3.5 text-accent" />
          <span>SaaS Gastronómico Multi-Tenant de Nueva Generación</span>
        </div>

        <h1 className="text-4xl sm:text-6xl font-black text-white tracking-tight max-w-4xl mx-auto leading-tight">
          La plataforma integral para hamburgueserías, cafés y restaurantes
        </h1>

        <p className="text-zinc-400 text-sm sm:text-base max-w-2xl mx-auto mt-6 leading-relaxed">
          Menú digital QR para salón, pedidos por delivery con geocodificación gratuita, tablero KDS de cocina en vivo y optimización de rutas con Inteligencia Artificial.
        </p>

        {/* Multi-Tenant Demo Showcase Cards */}
        <div className="mt-12 grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto text-left">
          {/* Business 1: Hamburguesería */}
          <div className="bg-[#18181B] border border-zinc-800 rounded-3xl p-6 shadow-xl relative overflow-hidden flex flex-col justify-between">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="px-3 py-1 rounded-full text-[11px] font-bold bg-accent/10 text-accent border border-accent/20 flex items-center gap-1.5">
                  <Utensils className="w-3.5 h-3.5" />
                  Hamburguesería Gourmet
                </span>
                <span className="text-xs font-mono text-zinc-500">/mankerz-burger</span>
              </div>
              <h3 className="text-xl font-bold text-white">Mankerz Burger & Co.</h3>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Catálogo de smash burgers con selección de medallones (Simple, Doble, Triple, Cuádruple, Quíntuple y Séxtuple), combos con papas rústicas, bebidas y delivery con optimización de rutas IA.
              </p>
            </div>

            <div className="mt-6 pt-4 border-t border-zinc-800/80 flex flex-wrap gap-2">
              <Link
                href="/mankerz-burger"
                className="flex-1 py-2.5 px-4 bg-accent hover:bg-accent-hover text-black font-extrabold text-xs rounded-xl transition text-center shadow-md shadow-accent/20 flex items-center justify-center gap-1.5"
              >
                <span>Ver Tienda</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                href="/mankerz-burger/admin"
                className="py-2.5 px-3 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 text-xs font-semibold rounded-xl border border-zinc-800 transition flex items-center gap-1"
                title="Panel Admin"
              >
                <Store className="w-3.5 h-3.5 text-accent" />
                <span>Admin</span>
              </Link>
              <Link
                href="/mankerz-burger/staff"
                className="py-2.5 px-3 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 text-xs font-semibold rounded-xl border border-zinc-800 transition flex items-center gap-1"
                title="KDS Cocina"
              >
                <ChefHat className="w-3.5 h-3.5 text-blue-400" />
                <span>KDS Cocina</span>
              </Link>
              <Link
                href="/mankerz-burger/delivery"
                className="py-2.5 px-3 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 text-xs font-semibold rounded-xl border border-zinc-800 transition flex items-center gap-1"
                title="Repartidor IA"
              >
                <Bike className="w-3.5 h-3.5 text-emerald-400" />
                <span>Delivery</span>
              </Link>
            </div>
          </div>

          {/* Business 2: Cafetería de Especialidad */}
          <div className="bg-[#18181B] border border-zinc-800 rounded-3xl p-6 shadow-xl relative overflow-hidden flex flex-col justify-between">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="px-3 py-1 rounded-full text-[11px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20 flex items-center gap-1.5">
                  <Coffee className="w-3.5 h-3.5" />
                  Café de Especialidad & Bakery
                </span>
                <span className="text-xs font-mono text-zinc-500">/mankerz-cafe</span>
              </div>
              <h3 className="text-xl font-bold text-white">Mankerz Specialty Coffee</h3>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Menú especializado con Flat White, Cold Brew Nitro, opciones de leche barista (Avena, Almendras), tostadas de masa madre con palta y huevo poché, croissants franceses y rolls de canela.
              </p>
            </div>

            <div className="mt-6 pt-4 border-t border-zinc-800/80 flex flex-wrap gap-2">
              <Link
                href="/mankerz-cafe"
                className="flex-1 py-2.5 px-4 bg-amber-500 hover:bg-amber-400 text-black font-extrabold text-xs rounded-xl transition text-center shadow-md shadow-amber-500/20 flex items-center justify-center gap-1.5"
              >
                <span>Ver Cafetería</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                href="/mankerz-cafe/admin"
                className="py-2.5 px-3 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 text-xs font-semibold rounded-xl border border-zinc-800 transition flex items-center gap-1"
                title="Panel Admin Cafetería"
              >
                <Store className="w-3.5 h-3.5 text-amber-400" />
                <span>Admin</span>
              </Link>
              <Link
                href="/mankerz-cafe/staff"
                className="py-2.5 px-3 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 text-xs font-semibold rounded-xl border border-zinc-800 transition flex items-center gap-1"
                title="KDS Barra y Cocina"
              >
                <ChefHat className="w-3.5 h-3.5 text-blue-400" />
                <span>KDS Barra</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Pillars */}
      <section className="max-w-7xl mx-auto px-6 py-16 border-t border-zinc-800/80">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-[#18181B] border border-zinc-800 rounded-3xl p-6 space-y-3 shadow-xl">
            <div className="w-12 h-12 rounded-2xl bg-accent/10 border border-accent/20 flex items-center justify-center text-accent">
              <QrCode className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-white">Menú QR & Salón Inteligente</h3>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Generá códigos QR por mesa en 1 clic. El cliente escanea, pide desde su teléfono y el pedido entra directo a la cocina con número de mesa bloqueado.
            </p>
          </div>

          <div className="bg-[#18181B] border border-zinc-800 rounded-3xl p-6 space-y-3 shadow-xl">
            <div className="w-12 h-12 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
              <ChefHat className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-white">KDS de Cocina en Tiempo Real</h3>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Tablero Kanban con Supabase Realtime. Badges por canal (Salón, Retiro, Delivery) y cálculo automático de vuelto para pagos en efectivo.
            </p>
          </div>

          <div className="bg-[#18181B] border border-zinc-800 rounded-3xl p-6 space-y-3 shadow-xl">
            <div className="w-12 h-12 rounded-2xl bg-yellow-500/10 border border-yellow-500/20 flex items-center justify-center text-yellow-400">
              <Sparkles className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-white">Rutas con IA & Leaflet Dark</h3>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Optimización de múltiples paradas con OSRM y OpenAI. Avisos en tiempo real al cliente cuando el delivery termina una entrega y va directo a su casa.
            </p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-zinc-800 py-8 text-center text-xs text-zinc-500">
        <p>© 2026 Mankerz Eats (eats.mankerz.xyz). Todos los derechos reservados.</p>
      </footer>
    </div>
  );
}
