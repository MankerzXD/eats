'use client';

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import { X, Plus, Minus, Check, Utensils } from 'lucide-react';
import { Product, ModifierGroup, OrderItemModifier, OrderItem } from '@/types/database';
import { formatCurrency } from '@/lib/utils/format';

interface ProductModalProps {
  product: Product | null;
  isOpen: boolean;
  onClose: () => void;
  onAddToCart: (item: OrderItem) => void;
}

export default function ProductModal({
  product,
  isOpen,
  onClose,
  onAddToCart,
}: ProductModalProps) {
  const [quantity, setQuantity] = useState(1);
  const [selectedModifiers, setSelectedModifiers] = useState<Record<string, string[]>>({});
  const [notes, setNotes] = useState('');

  // Reset state when opening product
  useEffect(() => {
    if (product) {
      setQuantity(1);
      setNotes('');
      // Preselect default required options if single select
      const initial: Record<string, string[]> = {};
      product.modifiers?.forEach((group) => {
        if (group.required && group.max_select === 1 && group.options.length > 0) {
          initial[group.name] = [group.options[0].name];
        } else {
          initial[group.name] = [];
        }
      });
      setSelectedModifiers(initial);
    }
  }, [product, isOpen]);

  if (!isOpen || !product) return null;

  // Toggle modifier option
  const handleToggleModifier = (group: ModifierGroup, optionName: string) => {
    const current = selectedModifiers[group.name] || [];

    if (group.max_select === 1) {
      // Single select
      if (group.required) {
        setSelectedModifiers({ ...selectedModifiers, [group.name]: [optionName] });
      } else {
        const isSelected = current.includes(optionName);
        setSelectedModifiers({
          ...selectedModifiers,
          [group.name]: isSelected ? [] : [optionName],
        });
      }
    } else {
      // Multiple select
      if (current.includes(optionName)) {
        setSelectedModifiers({
          ...selectedModifiers,
          [group.name]: current.filter((item) => item !== optionName),
        });
      } else {
        if (current.length < group.max_select) {
          setSelectedModifiers({
            ...selectedModifiers,
            [group.name]: [...current, optionName],
          });
        }
      }
    }
  };

  // Calculate unit price based on base price + modifiers
  let unitPrice = Number(product.base_price);
  const chosenModifiersList: OrderItemModifier[] = [];

  product.modifiers?.forEach((group) => {
    const chosenInGroup = selectedModifiers[group.name] || [];
    chosenInGroup.forEach((optName) => {
      const foundOpt = group.options.find((o) => o.name === optName);
      if (foundOpt) {
        unitPrice += Number(foundOpt.price);
        chosenModifiersList.push({
          group_name: group.name,
          option_name: foundOpt.name,
          price: Number(foundOpt.price),
        });
      }
    });
  });

  const totalPrice = unitPrice * quantity;

  // Validate required groups
  const isFormValid = (product.modifiers || []).every((group) => {
    if (!group.required) return true;
    const selected = selectedModifiers[group.name] || [];
    return selected.length >= 1;
  });

  const handleAdd = () => {
    if (!isFormValid) return;

    onAddToCart({
      product_id: product.id,
      name: product.name,
      base_price: Number(product.base_price),
      unit_price: unitPrice,
      quantity,
      subtotal: totalPrice,
      selected_modifiers: chosenModifiersList,
      notes: notes.trim() || undefined,
      image_url: product.image_url,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-[#18181B] border border-zinc-800 w-full max-w-lg rounded-t-3xl sm:rounded-3xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Header Image */}
        <div className="relative w-full h-56 bg-zinc-900 flex-shrink-0">
          {product.image_url ? (
            <Image
              src={product.image_url}
              alt={product.name}
              fill
              className="object-cover"
              sizes="(max-width: 640px) 100vw, 500px"
              priority
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-zinc-600">
              <Utensils className="w-12 h-12" />
            </div>
          )}
          <button
            onClick={onClose}
            aria-label="Cerrar modal"
            className="absolute top-4 right-4 z-10 w-9 h-9 bg-black/60 backdrop-blur-md rounded-full flex items-center justify-center text-zinc-300 hover:text-white border border-zinc-700 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          <div>
            <h2 className="text-xl font-bold text-white mb-1.5">{product.name}</h2>
            {product.description && (
              <p className="text-zinc-400 text-sm leading-relaxed">{product.description}</p>
            )}
            <div className="mt-3 text-lg font-bold text-accent">
              {formatCurrency(product.base_price)}
            </div>
          </div>

          {/* Modifiers List */}
          {product.modifiers && product.modifiers.length > 0 && (
            <div className="space-y-6 pt-2">
              {product.modifiers.map((group) => {
                const currentSelections = selectedModifiers[group.name] || [];
                return (
                  <div key={group.name} className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-zinc-200">
                        {group.name}
                        {group.required && (
                          <span className="ml-2 text-[11px] font-bold text-accent uppercase tracking-wider">
                            Obligatorio
                          </span>
                        )}
                      </h3>
                      <span className="text-xs text-zinc-500">
                        {group.max_select === 1
                          ? 'Elige 1'
                          : `Hasta ${group.max_select} opciones`}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {group.options.map((opt) => {
                        const isSelected = currentSelections.includes(opt.name);
                        return (
                          <button
                            key={opt.name}
                            type="button"
                            onClick={() => handleToggleModifier(group, opt.name)}
                            className={`flex items-center gap-2 py-2 px-3.5 rounded-full text-xs font-medium transition duration-150 border ${isSelected
                              ? 'bg-accent text-black border-accent font-semibold shadow-md shadow-accent/20'
                              : 'bg-zinc-900/90 text-zinc-300 border-zinc-800 hover:border-zinc-700 hover:bg-zinc-800'
                              }`}
                          >
                            {isSelected && <Check className="w-3.5 h-3.5" />}
                            <span>{opt.name}</span>
                            {opt.price > 0 && (
                              <span
                                className={`text-[11px] ${isSelected ? 'text-black/80' : 'text-zinc-400'
                                  }`}
                              >
                                +{formatCurrency(opt.price)}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Notes input */}
          <div className="space-y-2 pt-2">
            <label className="text-xs font-medium text-zinc-400">
              Aclaraciones o notas para la cocina:
            </label>
            <input
              type="text"
              placeholder="Ej: Sin cebolla, aderezo aparte..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm text-zinc-200 placeholder-zinc-600 focus:outline-none focus:border-accent transition"
            />
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 sm:p-5 bg-zinc-900/90 border-t border-zinc-800 flex items-center gap-4 flex-shrink-0">
          <div className="flex items-center bg-zinc-800 rounded-full border border-zinc-700/60 p-1">
            <button
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              disabled={quantity <= 1}
              aria-label="Disminuir cantidad"
              className="w-8 h-8 rounded-full flex items-center justify-center text-zinc-300 hover:text-white disabled:opacity-40 transition"
            >
              <Minus className="w-4 h-4" />
            </button>
            <span className="w-8 text-center text-sm font-semibold text-white">
              {quantity}
            </span>
            <button
              onClick={() => setQuantity((q) => q + 1)}
              aria-label="Aumentar cantidad"
              className="w-8 h-8 rounded-full flex items-center justify-center text-zinc-300 hover:text-white transition"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          <button
            onClick={handleAdd}
            disabled={!isFormValid}
            className="flex-1 py-3 px-4 bg-accent hover:bg-accent-hover text-black font-bold rounded-2xl transition duration-150 flex items-center justify-between shadow-lg shadow-accent/20 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <span>{isFormValid ? 'Agregar al pedido' : 'Selecciona opciones requeridas'}</span>
            <span>{formatCurrency(totalPrice)}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
