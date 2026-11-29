'use client';

import React from 'react';
import { ShoppingBag, ArrowRight } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { formatCurrency } from '@/lib/utils/format';

interface BottomBarProps {
  onOpenCheckout: () => void;
}

export default function BottomBar({ onOpenCheckout }: BottomBarProps) {
  const { itemsCount, totalAmount } = useCart();

  if (itemsCount === 0) return null;

  return (
    <div className="fixed bottom-0 left-0 right-0 z-40 p-4 pointer-events-none">
      <div className="max-w-md mx-auto pointer-events-auto">
        <button
          onClick={onOpenCheckout}
          className="w-full bg-[#18181B]/95 backdrop-blur-xl border border-zinc-700/80 hover:border-accent text-white p-3.5 rounded-2xl shadow-2xl transition duration-200 flex items-center justify-between group"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-accent text-black font-extrabold flex items-center justify-center text-sm shadow-md shadow-accent/30">
              {itemsCount}
            </div>
            <div className="text-left">
              <span className="text-[11px] text-zinc-400 block font-medium">Ver mi pedido</span>
              <span className="text-base font-bold text-accent font-mono">
                {formatCurrency(totalAmount)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 pr-2 text-sm font-semibold text-white group-hover:translate-x-1 transition duration-150">
            <span>Continuar</span>
            <ArrowRight className="w-4 h-4 text-accent" />
          </div>
        </button>
      </div>
    </div>
  );
}
