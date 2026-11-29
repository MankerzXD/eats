'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Store,
  Utensils,
  QrCode,
  CreditCard,
  ChefHat,
  Bike,
  ShieldCheck,
  Receipt,
} from 'lucide-react';

interface AdminNavProps {
  negocio: string;
}

export default function AdminNav({ negocio }: AdminNavProps) {
  const pathname = usePathname();

  const links = [
    { href: `/${negocio}/admin`, label: 'Panel Principal', icon: Store, exact: true },
    { href: `/${negocio}/admin/billing`, label: 'Suscripción & Plan', icon: Receipt },
    { href: `/${negocio}/staff`, label: 'KDS Cocina', icon: ChefHat, external: true },
    { href: `/${negocio}/delivery`, label: 'Vista Delivery', icon: Bike, external: true },
  ];

  return (
    <nav className="bg-[#18181B] border-b border-zinc-800 px-4 py-3">
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        <div className="flex items-center gap-6">
          <Link
            href={`/${negocio}/admin`}
            className="flex items-center gap-2 font-black text-white text-base tracking-tight"
          >
            <span className="w-8 h-8 rounded-xl bg-accent text-black flex items-center justify-center font-extrabold text-sm shadow-md shadow-accent/20">
              M
            </span>
            <span>Mankerz Eats Admin</span>
          </Link>

          <div className="hidden md:flex items-center gap-2">
            {links.map((link) => {
              const isActive = link.exact
                ? pathname === link.href
                : pathname.startsWith(link.href);

              const Icon = link.icon;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                    isActive
                      ? 'bg-zinc-800 text-accent border border-zinc-700'
                      : 'text-zinc-400 hover:text-white hover:bg-zinc-800/60'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{link.label}</span>
                </Link>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href={`/${negocio}`}
            target="_blank"
            className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-accent/10 border border-accent/30 text-accent hover:bg-accent/20 transition flex items-center gap-1"
          >
            <span>Ver Tienda</span>
            <span>↗</span>
          </Link>
        </div>
      </div>
    </nav>
  );
}
