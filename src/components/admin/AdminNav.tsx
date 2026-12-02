'use client';

import React, { useState, useRef, useEffect } from 'react';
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
  ChevronDown,
  MapPin,
  Building2,
} from 'lucide-react';
import { Branch } from '@/types/database';
import LogoutButton from '@/components/auth/LogoutButton';

interface AdminNavProps {
  negocio: string;
  branches?: Branch[];
}

export default function AdminNav({ negocio, branches = [] }: AdminNavProps) {
  const pathname = usePathname();
  const [showKdsMenu, setShowKdsMenu] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const hasMultipleBranches = branches.length > 1;

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShowKdsMenu(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const links = [
    { href: `/${negocio}/admin`, label: 'Panel Principal', icon: Store, exact: true },
    { href: `/${negocio}/admin/billing`, label: 'Suscripción & Plan', icon: Receipt },
  ];

  return (
    <nav className="bg-[#18181B] border-b border-zinc-800 px-4 py-3 relative z-40">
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

            {/* KDS Cocina with Branch Selector if multiple branches */}
            {hasMultipleBranches ? (
              <div className="relative" ref={dropdownRef}>
                <div className="flex items-center">
                  <Link
                    href={`/${negocio}/staff`}
                    target="_blank"
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-l-xl text-xs font-semibold text-zinc-400 hover:text-white hover:bg-zinc-800/60 transition"
                  >
                    <ChefHat className="w-3.5 h-3.5 text-accent" />
                    <span>KDS Cocina</span>
                  </Link>
                  <button
                    onClick={() => setShowKdsMenu((prev) => !prev)}
                    className="px-2 py-1.5 rounded-r-xl border-l border-zinc-800/80 text-zinc-400 hover:text-white hover:bg-zinc-800/60 transition"
                    title="Elegir sucursal de cocina"
                  >
                    <ChevronDown className="w-3 h-3" />
                  </button>
                </div>

                {showKdsMenu && (
                  <div className="absolute left-0 mt-2 w-64 bg-[#18181B] border border-zinc-800 rounded-2xl p-2 shadow-2xl space-y-1 z-50 animate-fade-in">
                    <span className="text-[10px] text-zinc-500 font-bold uppercase px-3 py-1 block">
                      Seleccionar Cocina (KDS)
                    </span>
                    {branches.map((b) => (
                      <Link
                        key={b.id}
                        href={`/${negocio}/staff?branch=${b.id}`}
                        target="_blank"
                        onClick={() => setShowKdsMenu(false)}
                        className="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-zinc-300 hover:text-white hover:bg-zinc-800/80 transition group"
                      >
                        <div className="flex items-center gap-2 truncate">
                          <MapPin className="w-3.5 h-3.5 text-accent flex-shrink-0" />
                          <span className="truncate">{b.name}</span>
                        </div>
                        <span className="text-[10px] text-zinc-500 group-hover:text-accent">↗</span>
                      </Link>
                    ))}
                    <div className="pt-1 border-t border-zinc-800">
                      <Link
                        href={`/${negocio}/staff?branch=all`}
                        target="_blank"
                        onClick={() => setShowKdsMenu(false)}
                        className="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold text-accent hover:bg-accent/10 transition"
                      >
                        <div className="flex items-center gap-2">
                          <Building2 className="w-3.5 h-3.5" />
                          <span>Todas las sucursales</span>
                        </div>
                        <span className="text-[10px]">↗</span>
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <Link
                href={`/${negocio}/staff`}
                target="_blank"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-zinc-400 hover:text-white hover:bg-zinc-800/60 transition"
              >
                <ChefHat className="w-3.5 h-3.5" />
                <span>KDS Cocina</span>
              </Link>
            )}

            <Link
              href={`/${negocio}/delivery`}
              target="_blank"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-zinc-400 hover:text-white hover:bg-zinc-800/60 transition"
            >
              <Bike className="w-3.5 h-3.5" />
              <span>Vista Delivery</span>
            </Link>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href={`/${negocio}`}
            target="_blank"
            className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-accent/10 border border-accent/30 text-accent hover:bg-accent/20 transition flex items-center gap-1"
          >
            <span>Ver Tienda</span>
            <span>↗</span>
          </Link>
          <LogoutButton />
        </div>
      </div>
    </nav>
  );
}
