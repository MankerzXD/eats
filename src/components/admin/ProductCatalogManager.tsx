'use client';

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import {
  Plus,
  Edit2,
  Trash2,
  Upload,
  Eye,
  EyeOff,
  CheckCircle,
  XCircle,
  Layers,
  Sparkles,
  Utensils,
  Percent,
  PauseCircle,
  PlayCircle,
  Pause,
  Play,
  AlertTriangle,
  Store,
  X,
  RefreshCw,
} from 'lucide-react';
import { Product, Category, Branch, BranchProduct, ModifierGroup } from '@/types/database';
import { formatCurrency, generateUUID, isValidUUID } from '@/lib/utils/format';
import { compressProductImage } from '@/lib/utils/compressImage';
import { createClient } from '@/lib/supabase/client';

interface ProductCatalogManagerProps {
  businessId: string;
  initialProducts: Product[];
  categories: Category[];
  branches: Branch[];
  initialBranchProducts: BranchProduct[];
  onUpdateProducts?: (products: Product[]) => void;
}

export default function ProductCatalogManager({
  businessId,
  initialProducts,
  categories,
  branches,
  initialBranchProducts,
  onUpdateProducts,
}: ProductCatalogManagerProps) {
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [branchProducts, setBranchProducts] = useState<BranchProduct[]>(initialBranchProducts);
  const [editingProduct, setEditingProduct] = useState<Partial<Product> | null>(null);
  const [selectedBranchFilter, setSelectedBranchFilter] = useState<string>(branches[0]?.id || '');
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Action Modals State
  const [discountModalProduct, setDiscountModalProduct] = useState<Product | null>(null);
  const [discountPercentage, setDiscountPercentage] = useState<number>(15);
  const [isApplyingDiscount, setIsApplyingDiscount] = useState(false);

  const [pauseModalProduct, setPauseModalProduct] = useState<Product | null>(null);
  const [isUpdatingPause, setIsUpdatingPause] = useState(false);

  const [deleteModalProduct, setDeleteModalProduct] = useState<Product | null>(null);
  const [isDeletingProduct, setIsDeletingProduct] = useState(false);

  useEffect(() => {
    setProducts(initialProducts);
  }, [initialProducts]);

  useEffect(() => {
    setBranchProducts(initialBranchProducts);
  }, [initialBranchProducts]);

  const updateProductList = (next: Product[]) => {
    setProducts(next);
    onUpdateProducts?.(next);
  };

  // Filter matrix state
  const getBranchProductState = (productId: string, branchId: string) => {
    return (
      branchProducts.find((bp) => bp.product_id === productId && bp.branch_id === branchId) || {
        is_visible: true,
        is_available: true,
      }
    );
  };

  const toggleBranchVisibility = async (productId: string, branchId: string) => {
    const current = getBranchProductState(productId, branchId);
    const updated = !current.is_visible;

    setBranchProducts((prev) => {
      const idx = prev.findIndex((bp) => bp.product_id === productId && bp.branch_id === branchId);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], is_visible: updated };
        return copy;
      }
      return [
        ...prev,
        {
          id: generateUUID(),
          branch_id: branchId,
          product_id: productId,
          is_visible: updated,
          is_available: true,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      ];
    });

    try {
      if (isValidUUID(branchId) && isValidUUID(productId)) {
        const supabase = createClient();
        await supabase.from('branch_products').upsert(
          {
            branch_id: branchId,
            product_id: productId,
            is_visible: updated,
          },
          { onConflict: 'branch_id,product_id' }
        );
      }
    } catch (err) {
      console.warn('Upsert branch product notice:', err);
    }
  };

  const toggleBranchAvailability = async (productId: string, branchId: string) => {
    const current = getBranchProductState(productId, branchId);
    const updated = !current.is_available;

    setBranchProducts((prev) => {
      const idx = prev.findIndex((bp) => bp.product_id === productId && bp.branch_id === branchId);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], is_available: updated };
        return copy;
      }
      return [
        ...prev,
        {
          id: generateUUID(),
          branch_id: branchId,
          product_id: productId,
          is_visible: true,
          is_available: updated,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      ];
    });

    try {
      if (isValidUUID(branchId) && isValidUUID(productId)) {
        const supabase = createClient();
        await supabase.from('branch_products').upsert(
          {
            branch_id: branchId,
            product_id: productId,
            is_available: updated,
          },
          { onConflict: 'branch_id,product_id' }
        );
      }
    } catch (err) {
      console.warn('Upsert branch product stock notice:', err);
    }
  };

  // Image Upload handler with client-side WebP compression
  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    try {
      // 1. Mandatory browser compression to WebP (max 800px, quality 0.8)
      const compressedFile = await compressProductImage(file, {
        maxWidthOrHeight: 800,
        initialQuality: 0.8,
        fileType: 'image/webp',
      });

      // 2. Upload to Supabase Storage bucket 'products'
      const supabase = createClient();
      const fileExt = 'webp';
      const fileName = `${businessId}/${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;

      const { data, error } = await supabase.storage
        .from('products')
        .upload(fileName, compressedFile, {
          contentType: 'image/webp',
          upsert: true,
        });

      if (error) {
        console.warn('Supabase storage upload error, using local object URL:', error.message);
        const localPreviewUrl = URL.createObjectURL(compressedFile);
        setEditingProduct((prev) => ({ ...prev, image_url: localPreviewUrl }));
      } else {
        const {
          data: { publicUrl },
        } = supabase.storage.from('products').getPublicUrl(fileName);
        setEditingProduct((prev) => ({ ...prev, image_url: publicUrl }));
      }
    } catch (err) {
      console.error('Image compression or upload error:', err);
    } finally {
      setIsUploading(false);
    }
  };

  const handleStartCreateProduct = () => {
    setEditingProduct({
      business_id: businessId,
      category_id: categories[0]?.id || null,
      name: '',
      description: '',
      base_price: 0,
      image_url: '',
      modifiers: [],
    });
  };

  // Modifiers management for currently edited product
  const handleAddModifierGroup = () => {
    if (!editingProduct) return;
    const current = editingProduct.modifiers || [];
    const newGroup: ModifierGroup = {
      name: `Nuevo Grupo ${current.length + 1}`,
      required: false,
      max_select: 1,
      options: [
        { name: 'Opción 1', price: 0 },
        { name: 'Opción 2', price: 1500 },
      ],
    };
    setEditingProduct({ ...editingProduct, modifiers: [...current, newGroup] });
  };

  const handleUpdateModifierGroup = (idx: number, updated: Partial<ModifierGroup>) => {
    if (!editingProduct) return;
    const current = [...(editingProduct.modifiers || [])];
    current[idx] = { ...current[idx], ...updated };
    setEditingProduct({ ...editingProduct, modifiers: current });
  };

  const handleRemoveModifierGroup = (idx: number) => {
    if (!editingProduct) return;
    const current = [...(editingProduct.modifiers || [])];
    current.splice(idx, 1);
    setEditingProduct({ ...editingProduct, modifiers: current });
  };

  const handleAddOptionToGroup = (groupIdx: number) => {
    if (!editingProduct) return;
    const current = [...(editingProduct.modifiers || [])];
    const group = { ...current[groupIdx] };
    group.options = [...group.options, { name: '', price: 0 }];
    current[groupIdx] = group;
    setEditingProduct({ ...editingProduct, modifiers: current });
  };

  const handleUpdateOption = (
    groupIdx: number,
    optIdx: number,
    field: 'name' | 'price',
    val: string | number
  ) => {
    if (!editingProduct) return;
    const current = [...(editingProduct.modifiers || [])];
    const group = { ...current[groupIdx] };
    const opts = [...group.options];
    opts[optIdx] = {
      ...opts[optIdx],
      [field]: field === 'price' ? Number(val) || 0 : String(val),
    };
    group.options = opts;
    current[groupIdx] = group;
    setEditingProduct({ ...editingProduct, modifiers: current });
  };

  const handleRemoveOption = (groupIdx: number, optIdx: number) => {
    if (!editingProduct) return;
    const current = [...(editingProduct.modifiers || [])];
    const group = { ...current[groupIdx] };
    group.options = group.options.filter((_, i) => i !== optIdx);
    current[groupIdx] = group;
    setEditingProduct({ ...editingProduct, modifiers: current });
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct || !editingProduct.name) return;

    setIsSaving(true);
    try {
      const supabase = createClient();
      if (editingProduct.id) {
        // Update
        if (isValidUUID(editingProduct.id)) {
          await supabase
            .from('products')
            .update({
              name: editingProduct.name,
              description: editingProduct.description,
              base_price: editingProduct.base_price,
              category_id: editingProduct.category_id,
              image_url: editingProduct.image_url,
              modifiers: editingProduct.modifiers || [],
              updated_at: new Date().toISOString(),
            })
            .eq('id', editingProduct.id);
        }

        updateProductList(
          products.map((p) =>
            p.id === editingProduct.id ? ({ ...p, ...editingProduct } as Product) : p
          )
        );
      } else {
        // Insert
        const newPayload = {
          ...editingProduct,
          business_id: businessId,
        };
        const { data } = await supabase
          .from('products')
          .insert(newPayload)
          .select()
          .single();

        if (data) {
          updateProductList([...products, data]);
        } else {
          const mockNew: Product = {
            ...newPayload,
            id: generateUUID(),
            name: newPayload.name || 'Nuevo Producto',
            base_price: newPayload.base_price || 0,
            description: newPayload.description || null,
            category_id: newPayload.category_id || null,
            image_url: newPayload.image_url || null,
            modifiers: newPayload.modifiers || [],
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          };
          updateProductList([...products, mockNew]);
        }
      }
      setEditingProduct(null);
    } catch (err) {
      console.error('Error saving product:', err);
    } finally {
      setIsSaving(false);
    }
  };

  const getStoredOriginalPrice = (productId: string): number | null => {
    if (typeof window === 'undefined') return null;
    const val = localStorage.getItem(`mankerz_orig_price_${productId}`);
    return val ? parseFloat(val) : null;
  };

  const handleOpenDiscountModal = (p: Product) => {
    setDiscountModalProduct(p);
    const origPrice = getStoredOriginalPrice(p.id);
    if (origPrice && origPrice > p.base_price) {
      const calcPercent = Math.round(((origPrice - p.base_price) / origPrice) * 100);
      setDiscountPercentage(calcPercent > 0 ? calcPercent : 15);
    } else {
      setDiscountPercentage(15);
    }
  };

  const handleApplyDiscount = async () => {
    if (!discountModalProduct) return;
    const origPrice = getStoredOriginalPrice(discountModalProduct.id);
    const baseForDiscount = origPrice || discountModalProduct.base_price;
    const discountAmount = Math.round(baseForDiscount * (discountPercentage / 100));
    const newPrice = Math.max(1, baseForDiscount - discountAmount);

    setIsApplyingDiscount(true);
    try {
      if (isValidUUID(discountModalProduct.id)) {
        const supabase = createClient();
        await supabase
          .from('products')
          .update({ base_price: newPrice, updated_at: new Date().toISOString() })
          .eq('id', discountModalProduct.id);
      }

      if (typeof window !== 'undefined') {
        localStorage.setItem(`mankerz_orig_price_${discountModalProduct.id}`, baseForDiscount.toString());
      }

      const next = products.map((p) =>
        p.id === discountModalProduct.id ? { ...p, base_price: newPrice } : p
      );
      updateProductList(next);
      setDiscountModalProduct(null);
    } catch (err) {
      console.error('Error applying discount:', err);
    } finally {
      setIsApplyingDiscount(false);
    }
  };

  const handleRestoreOriginalPrice = async () => {
    if (!discountModalProduct) return;
    const origPrice = getStoredOriginalPrice(discountModalProduct.id);
    if (!origPrice) return;

    setIsApplyingDiscount(true);
    try {
      if (isValidUUID(discountModalProduct.id)) {
        const supabase = createClient();
        await supabase
          .from('products')
          .update({ base_price: origPrice, updated_at: new Date().toISOString() })
          .eq('id', discountModalProduct.id);
      }

      if (typeof window !== 'undefined') {
        localStorage.removeItem(`mankerz_orig_price_${discountModalProduct.id}`);
      }

      const next = products.map((p) =>
        p.id === discountModalProduct.id ? { ...p, base_price: origPrice } : p
      );
      updateProductList(next);
      setDiscountModalProduct(null);
    } catch (err) {
      console.error('Error restoring price:', err);
    } finally {
      setIsApplyingDiscount(false);
    }
  };

  const handleSetBranchAvailability = async (
    productId: string,
    branchId: string,
    isAvailable: boolean
  ) => {
    setBranchProducts((prev) => {
      const idx = prev.findIndex((bp) => bp.product_id === productId && bp.branch_id === branchId);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], is_available: isAvailable };
        return copy;
      }
      return [
        ...prev,
        {
          id: generateUUID(),
          branch_id: branchId,
          product_id: productId,
          is_visible: true,
          is_available: isAvailable,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      ];
    });

    if (isValidUUID(branchId) && isValidUUID(productId)) {
      try {
        const supabase = createClient();
        await supabase.from('branch_products').upsert(
          {
            branch_id: branchId,
            product_id: productId,
            is_available: isAvailable,
          },
          { onConflict: 'branch_id,product_id' }
        );
      } catch (err) {
        console.warn('Upsert branch product notice:', err);
      }
    }
  };

  const handleBulkBranchAvailability = async (productId: string, isAvailable: boolean) => {
    setIsUpdatingPause(true);
    try {
      for (const b of branches) {
        await handleSetBranchAvailability(productId, b.id, isAvailable);
      }
    } finally {
      setIsUpdatingPause(false);
    }
  };

  const handleConfirmDeleteProduct = async () => {
    if (!deleteModalProduct) return;
    setIsDeletingProduct(true);
    try {
      const next = products.filter((p) => p.id !== deleteModalProduct.id);
      updateProductList(next);

      if (typeof window !== 'undefined') {
        localStorage.removeItem(`mankerz_orig_price_${deleteModalProduct.id}`);
      }

      if (isValidUUID(deleteModalProduct.id)) {
        const supabase = createClient();
        await supabase.from('branch_products').delete().eq('product_id', deleteModalProduct.id);
        await supabase.from('products').delete().eq('id', deleteModalProduct.id);
      }
      setDeleteModalProduct(null);
    } catch (err) {
      console.error('Error deleting product completely:', err);
    } finally {
      setIsDeletingProduct(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Layers className="w-5 h-5 text-accent" />
            Catálogo Centralizado & Matriz por Sucursal
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            Crea cada producto una sola vez a nivel marca y controla la visibilidad y stock por sucursal sin duplicar.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {branches.length > 1 && (
            <select
              value={selectedBranchFilter}
              onChange={(e) => setSelectedBranchFilter(e.target.value)}
              className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-300 focus:outline-none focus:border-accent"
            >
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  Viendo: {b.name}
                </option>
              ))}
            </select>
          )}

          <button
            onClick={handleStartCreateProduct}
            className="px-4 py-2 bg-accent hover:bg-accent-hover text-black font-bold text-xs rounded-xl flex items-center gap-1.5 transition shadow-md shadow-accent/20"
          >
            <Plus className="w-4 h-4" />
            Nuevo Producto
          </button>
        </div>
      </div>

      {/* Products Table with Branch Matrix Toggles */}
      <div className="bg-[#18181B] border border-zinc-800 rounded-3xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-zinc-900/80 border-b border-zinc-800 text-zinc-400 font-semibold uppercase tracking-wider">
              <tr>
                <th className="py-3 px-4">Producto</th>
                <th className="py-3 px-4">Precio Base</th>
                <th className="py-3 px-4">Categoría</th>
                {branches.map((b) => (
                  <th key={b.id} className="py-3 px-4 text-center">
                    <span className="truncate block max-w-[120px]">{b.name}</span>
                    <span className="text-[10px] text-zinc-500 font-normal normal-case">
                      Visible / Stock
                    </span>
                  </th>
                ))}
                <th className="py-3 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/70 text-zinc-300">
              {products.length === 0 ? (
                <tr>
                  <td colSpan={branches.length + 4} className="py-14 text-center">
                    <div className="max-w-sm mx-auto space-y-3">
                      <div className="w-12 h-12 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center mx-auto text-zinc-500">
                        <Utensils className="w-5 h-5 text-accent" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-white">Tu catálogo está vacío</p>
                        <p className="text-xs text-zinc-400 mt-0.5">
                          Aún no cargaste ningún producto en este negocio. Empezá agregando tu primer plato o bebida.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setEditingProduct({
                            name: '',
                            base_price: 0,
                            description: '',
                            category_id: categories[0]?.id || '',
                            modifiers: [],
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-accent text-black font-bold text-xs hover:bg-accent-hover transition shadow-md shadow-accent/20"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Crear Primer Producto</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                products.map((p) => {
                  const origPrice = getStoredOriginalPrice(p.id);
                  const hasDiscount = origPrice !== null && origPrice > p.base_price;
                  const discountPct = hasDiscount ? Math.round(((origPrice - p.base_price) / origPrice) * 100) : 0;

                  const isPausedInAnyBranch = branches.length > 0 && branches.some((b) => {
                    const bp = getBranchProductState(p.id, b.id);
                    return !bp.is_available;
                  });
                  const isPausedInAllBranches = branches.length > 0 && branches.every((b) => {
                    const bp = getBranchProductState(p.id, b.id);
                    return !bp.is_available;
                  });

                  return (
                    <tr key={p.id} className="hover:bg-zinc-900/40 transition">
                      {/* Product Info */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="relative w-12 h-12 rounded-xl overflow-hidden bg-zinc-900 border border-zinc-800 flex-shrink-0">
                            {p.image_url ? (
                              <Image
                                src={p.image_url}
                                alt={p.name}
                                fill
                                className="object-cover"
                                sizes="48px"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-zinc-600">
                                <Utensils className="w-5 h-5" />
                              </div>
                            )}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-white text-sm block">{p.name}</span>
                              {hasDiscount && (
                                <span className="px-1.5 py-0.5 rounded-md bg-amber-500/10 text-amber-400 border border-amber-500/20 text-[10px] font-bold">
                                  {discountPct}% OFF
                                </span>
                              )}
                            </div>
                            {p.modifiers && p.modifiers.length > 0 && (
                              <span className="text-[10px] text-zinc-500 block">
                                {p.modifiers.length} grupo(s) de modificadores
                              </span>
                            )}
                            {isPausedInAllBranches && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-medium text-rose-400 bg-rose-500/10 px-2 py-0.5 rounded-full border border-rose-500/20 mt-1">
                                <PauseCircle className="w-3 h-3" /> Pausado en todas las sucursales
                              </span>
                            )}
                            {!isPausedInAllBranches && isPausedInAnyBranch && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-medium text-orange-400 bg-orange-500/10 px-2 py-0.5 rounded-full border border-orange-500/20 mt-1">
                                <PauseCircle className="w-3 h-3" /> Pausado en algunas sucursales
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Base Price */}
                      <td className="py-3 px-4 font-mono font-bold text-accent">
                        <div className="flex flex-col">
                          <span>{formatCurrency(p.base_price)}</span>
                          {hasDiscount && (
                            <span className="text-[10px] text-zinc-500 line-through font-normal">
                              {formatCurrency(origPrice)}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Category */}
                      <td className="py-3 px-4 text-zinc-400">
                        {categories.find((c) => c.id === p.category_id)?.name || 'Sin categoría'}
                      </td>

                      {/* Branch Matrix Toggles for each branch */}
                      {branches.map((b) => {
                        const state = getBranchProductState(p.id, b.id);
                        return (
                          <td key={b.id} className="py-3 px-4 text-center">
                            <div className="inline-flex items-center gap-2 bg-zinc-900/90 border border-zinc-800 p-1 rounded-xl">
                              {/* Visibility Toggle */}
                              <button
                                type="button"
                                onClick={() => toggleBranchVisibility(p.id, b.id)}
                                className={`p-1.5 rounded-lg text-xs transition ${
                                  state.is_visible
                                    ? 'text-accent hover:bg-accent/10'
                                    : 'text-zinc-600 hover:text-zinc-400'
                                }`}
                                title={state.is_visible ? 'Visible en menú' : 'Oculto'}
                              >
                                {state.is_visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                              </button>

                              {/* Availability Toggle */}
                              <button
                                type="button"
                                onClick={() => toggleBranchAvailability(p.id, b.id)}
                                className={`p-1.5 rounded-lg text-xs transition ${
                                  state.is_available
                                    ? 'text-emerald-400 hover:bg-emerald-500/10'
                                    : 'text-red-500 hover:bg-red-500/10'
                                }`}
                                title={state.is_available ? 'Disponible en stock' : 'Agotado'}
                              >
                                {state.is_available ? <CheckCircle className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                              </button>
                            </div>
                          </td>
                        );
                      })}

                      {/* Actions */}
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* 1. Aplicar Descuento (%) */}
                          <button
                            type="button"
                            onClick={() => handleOpenDiscountModal(p)}
                            aria-label="Aplicar descuento"
                            title={hasDiscount ? `Modificar descuento actual (${discountPct}% OFF)` : 'Aplicar descuento (%)'}
                            className={`p-1.5 rounded-xl transition ${
                              hasDiscount
                                ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30 hover:bg-amber-500/30'
                                : 'bg-zinc-800 hover:bg-amber-500/20 text-zinc-400 hover:text-amber-400'
                            }`}
                          >
                            <Percent className="w-3.5 h-3.5" />
                          </button>

                          {/* 2. Editar */}
                          <button
                            type="button"
                            onClick={() => setEditingProduct(p)}
                            aria-label="Editar producto"
                            title="Editar producto"
                            className="p-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white transition"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>

                          {/* 3. Pausar */}
                          <button
                            type="button"
                            onClick={() => setPauseModalProduct(p)}
                            aria-label="Pausar en sucursal"
                            title={
                              isPausedInAllBranches
                                ? 'Pausado en todas las sucursales'
                                : isPausedInAnyBranch
                                ? 'Pausado en algunas sucursales'
                                : 'Pausar en sucursales'
                            }
                            className={`p-1.5 rounded-xl transition ${
                              isPausedInAllBranches
                                ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30 hover:bg-rose-500/30'
                                : isPausedInAnyBranch
                                ? 'bg-orange-500/20 text-orange-400 border border-orange-500/30 hover:bg-orange-500/30'
                                : 'bg-zinc-800 hover:bg-orange-500/20 text-zinc-400 hover:text-orange-400'
                            }`}
                          >
                            <PauseCircle className="w-3.5 h-3.5" />
                          </button>

                          {/* 4. Eliminar por completo */}
                          <button
                            type="button"
                            onClick={() => setDeleteModalProduct(p)}
                            aria-label="Eliminar producto"
                            title="Eliminar por completo"
                            className="p-1.5 rounded-xl bg-zinc-800 hover:bg-rose-500/20 text-zinc-400 hover:text-rose-400 transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Product Edit / Create Modal */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-[#18181B] border border-zinc-800 w-full max-w-xl rounded-3xl p-6 shadow-2xl max-h-[92vh] overflow-y-auto space-y-5">
            <h3 className="text-lg font-bold text-white">
              {editingProduct.id ? 'Editar Producto' : 'Crear Nuevo Producto'}
            </h3>

            <form onSubmit={handleSaveProduct} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-zinc-300 block mb-1">
                  Nombre del Plato / Producto
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej: Smash Bacon Doble Deluxe"
                  value={editingProduct.name || ''}
                  onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-accent"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-zinc-300 block mb-1">
                    Precio Base ($ ARS)
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    step={100}
                    value={
                      editingProduct.base_price === 0
                        ? ''
                        : editingProduct.base_price !== undefined && editingProduct.base_price !== null
                        ? editingProduct.base_price
                        : ''
                    }
                    placeholder="0"
                    onChange={(e) => {
                      const val = e.target.value === '' ? 0 : parseFloat(e.target.value);
                      setEditingProduct({
                        ...editingProduct,
                        base_price: isNaN(val) ? 0 : val,
                      });
                    }}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2 text-xs text-white font-mono focus:outline-none focus:border-accent"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-zinc-300 block mb-1">
                    Categoría
                  </label>
                  <select
                    value={editingProduct.category_id || ''}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, category_id: e.target.value })
                    }
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-accent"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-zinc-300 block mb-1">
                  Descripción
                </label>
                <textarea
                  rows={2}
                  placeholder="Detalla los ingredientes y preparación..."
                  value={editingProduct.description || ''}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, description: e.target.value })
                  }
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-accent"
                />
              </div>

              {/* Visual Modifier Groups Builder */}
              <div className="space-y-4 pt-3 border-t border-zinc-800">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-accent" />
                      <span>Modificadores y Adicionales (Sin Programar)</span>
                    </h4>
                    <p className="text-[11px] text-zinc-400">
                      Creá grupos como &quot;Cantidad de Medallones&quot; (Simple, Doble... Séxtuple), &quot;Tipo de Leche&quot;, &quot;Toppings&quot;, etc.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddModifierGroup}
                    className="px-2.5 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs rounded-xl transition flex items-center gap-1 border border-zinc-700 font-semibold"
                  >
                    <Plus className="w-3.5 h-3.5 text-accent" />
                    <span>Agregar Grupo</span>
                  </button>
                </div>

                {editingProduct.modifiers && editingProduct.modifiers.length > 0 ? (
                  <div className="space-y-3">
                    {editingProduct.modifiers.map((group, gIdx) => (
                      <div
                        key={gIdx}
                        className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-3.5 space-y-3"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <input
                            type="text"
                            placeholder="Nombre del grupo (ej: Cantidad de Medallones)"
                            value={group.name}
                            onChange={(e) =>
                              handleUpdateModifierGroup(gIdx, { name: e.target.value })
                            }
                            className="flex-1 bg-zinc-800/80 border border-zinc-700/80 rounded-xl px-3 py-1.5 text-xs text-white font-bold focus:outline-none focus:border-accent"
                          />
                          <button
                            type="button"
                            onClick={() => handleRemoveModifierGroup(gIdx)}
                            className="p-1.5 text-zinc-500 hover:text-red-400 transition"
                            title="Eliminar grupo"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="flex items-center gap-4 text-xs text-zinc-300">
                          <label className="flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={group.required}
                              onChange={(e) =>
                                handleUpdateModifierGroup(gIdx, { required: e.target.checked })
                              }
                              className="rounded border-zinc-700 bg-zinc-800 text-accent focus:ring-accent"
                            />
                            <span>Obligatorio</span>
                          </label>

                          <div className="flex items-center gap-1.5">
                            <span className="text-zinc-400">Máx opciones:</span>
                            <input
                              type="number"
                              min={1}
                              max={10}
                              value={group.max_select}
                              onChange={(e) =>
                                handleUpdateModifierGroup(gIdx, {
                                  max_select: parseInt(e.target.value) || 1,
                                })
                              }
                              className="w-14 bg-zinc-800/80 border border-zinc-700/80 rounded-lg px-2 py-1 text-xs text-center text-white focus:outline-none focus:border-accent font-mono"
                            />
                            <span className="text-[10px] text-zinc-500">
                              (1 = opción única / radio)
                            </span>
                          </div>
                        </div>

                        {/* Options */}
                        <div className="space-y-2 pt-1 border-t border-zinc-800/60">
                          <span className="text-[11px] font-semibold text-zinc-400 block">
                            Opciones de este grupo:
                          </span>
                          {group.options.map((opt, oIdx) => (
                            <div key={oIdx} className="flex items-center gap-2">
                              <input
                                type="text"
                                placeholder="Ej: Simple, Doble, Almendras..."
                                value={opt.name}
                                onChange={(e) =>
                                  handleUpdateOption(gIdx, oIdx, 'name', e.target.value)
                                }
                                className="flex-1 bg-zinc-800/60 border border-zinc-700/60 rounded-lg px-2.5 py-1 text-xs text-zinc-200 focus:outline-none focus:border-accent"
                              />
                              <div className="flex items-center gap-1">
                                <span className="text-xs text-zinc-500 font-mono">+$</span>
                                <input
                                  type="number"
                                  min={0}
                                  step={100}
                                  placeholder="0"
                                  value={opt.price}
                                  onChange={(e) =>
                                    handleUpdateOption(gIdx, oIdx, 'price', e.target.value)
                                  }
                                  className="w-20 bg-zinc-800/60 border border-zinc-700/60 rounded-lg px-2 py-1 text-xs text-zinc-200 font-mono focus:outline-none focus:border-accent"
                                />
                              </div>
                              <button
                                type="button"
                                onClick={() => handleRemoveOption(gIdx, oIdx)}
                                className="p-1 text-zinc-500 hover:text-red-400 transition"
                                title="Eliminar opción"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          ))}

                          <button
                            type="button"
                            onClick={() => handleAddOptionToGroup(gIdx)}
                            className="text-[11px] text-accent hover:underline flex items-center gap-1 pt-1 font-semibold"
                          >
                            <Plus className="w-3 h-3" />
                            <span>Agregar opción</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-zinc-500 italic bg-zinc-900/40 p-3 rounded-xl border border-zinc-800/50">
                    Este producto no tiene modificadores aún. Hacé clic en &quot;Agregar Grupo&quot; para añadir opciones de tamaño, cantidad de medallones, combos o toppings.
                  </p>
                )}
              </div>

              {/* WebP Image Upload with Browser Compression */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-zinc-300 block">
                  Foto del Producto (Compresión WebP automática)
                </label>

                <div className="flex items-center gap-4">
                  <div className="relative w-16 h-16 rounded-2xl overflow-hidden bg-zinc-900 border border-zinc-800 flex-shrink-0">
                    {editingProduct.image_url ? (
                      <Image
                        src={editingProduct.image_url}
                        alt="Preview"
                        fill
                        className="object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-zinc-600 text-xs">
                        Sin foto
                      </div>
                    )}
                  </div>

                  <div className="flex-1">
                    <label className="inline-flex items-center gap-2 px-3.5 py-2 bg-zinc-800 hover:bg-zinc-700 rounded-xl text-xs font-semibold text-zinc-200 cursor-pointer transition border border-zinc-700">
                      <Upload className="w-4 h-4 text-accent" />
                      <span>{isUploading ? 'Comprimiendo a WebP...' : 'Subir imagen'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleImageFileChange}
                        disabled={isUploading}
                        className="hidden"
                      />
                    </label>
                    <p className="text-[10px] text-zinc-500 mt-1">
                      Comprimida en el navegador a 800px WebP para máxima velocidad de carga.
                    </p>
                  </div>
                </div>
              </div>

              <div className="pt-4 flex justify-end gap-3 border-t border-zinc-800">
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="px-4 py-2 text-xs text-zinc-400 hover:text-white transition"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSaving || isUploading}
                  className="px-5 py-2.5 bg-accent hover:bg-accent-hover text-black font-bold text-xs rounded-xl transition shadow-md shadow-accent/20"
                >
                  {isSaving ? 'Guardando...' : 'Guardar Producto'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Aplicar Descuento */}
      {discountModalProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-[#18181B] border border-zinc-800 w-full max-w-md rounded-3xl p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                  <Percent className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">Aplicar Descuento</h3>
                  <p className="text-xs text-zinc-400">Promoción en precio base</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDiscountModalProduct(null)}
                className="p-1.5 rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Product Summary */}
            <div className="bg-zinc-900/80 border border-zinc-800 rounded-2xl p-3.5 flex items-center gap-3">
              <div className="relative w-12 h-12 rounded-xl overflow-hidden bg-zinc-800 flex-shrink-0">
                {discountModalProduct.image_url ? (
                  <Image
                    src={discountModalProduct.image_url}
                    alt={discountModalProduct.name}
                    fill
                    className="object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-zinc-500">
                    <Utensils className="w-5 h-5" />
                  </div>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <h4 className="font-bold text-white text-sm truncate">{discountModalProduct.name}</h4>
                <p className="text-xs text-zinc-400">
                  Precio actual:{' '}
                  <span className="font-mono font-semibold text-white">
                    {formatCurrency(discountModalProduct.base_price)}
                  </span>
                </p>
              </div>
            </div>

            {/* Stored original price & restore */}
            {(() => {
              const storedOrig = getStoredOriginalPrice(discountModalProduct.id);
              if (storedOrig && storedOrig > discountModalProduct.base_price) {
                return (
                  <div className="bg-amber-500/10 border border-amber-500/20 rounded-2xl p-3 flex items-center justify-between">
                    <div>
                      <p className="text-xs font-semibold text-amber-300">Precio original guardado</p>
                      <p className="text-sm font-mono font-bold text-white">{formatCurrency(storedOrig)}</p>
                    </div>
                    <button
                      type="button"
                      disabled={isApplyingDiscount}
                      onClick={handleRestoreOriginalPrice}
                      className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold text-zinc-200 rounded-xl transition flex items-center gap-1.5"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Restaurar</span>
                    </button>
                  </div>
                );
              }
              return null;
            })()}

            {/* Percentage Quick Selector */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-zinc-300 block">
                Seleccionar Porcentaje de Descuento
              </label>
              <div className="grid grid-cols-4 gap-2">
                {[10, 15, 20, 25, 30, 40, 50].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => setDiscountPercentage(pct)}
                    className={`py-2 text-xs font-bold rounded-xl border transition ${
                      discountPercentage === pct
                        ? 'bg-accent text-black border-accent shadow-md shadow-accent/20'
                        : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                    }`}
                  >
                    {pct}%
                  </button>
                ))}
                <div className="relative">
                  <input
                    type="number"
                    min="1"
                    max="99"
                    value={discountPercentage}
                    onChange={(e) =>
                      setDiscountPercentage(Math.max(1, Math.min(99, parseInt(e.target.value) || 1)))
                    }
                    className="w-full h-full py-2 px-2 bg-zinc-900 border border-zinc-800 rounded-xl text-center text-xs font-bold text-white focus:outline-none focus:border-accent"
                    placeholder="Otro %"
                  />
                </div>
              </div>
            </div>

            {/* Live calculation */}
            {(() => {
              const storedOrig = getStoredOriginalPrice(discountModalProduct.id);
              const baseForCalc = storedOrig || discountModalProduct.base_price;
              const discountAmt = Math.round(baseForCalc * (discountPercentage / 100));
              const finalPrice = Math.max(1, baseForCalc - discountAmt);
              return (
                <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 space-y-2">
                  <div className="flex justify-between text-xs text-zinc-400">
                    <span>Precio base inicial:</span>
                    <span className="font-mono font-medium">{formatCurrency(baseForCalc)}</span>
                  </div>
                  <div className="flex justify-between text-xs text-amber-400 font-semibold">
                    <span>Ahorro del cliente (-{discountPercentage}%):</span>
                    <span className="font-mono">-{formatCurrency(discountAmt)}</span>
                  </div>
                  <div className="pt-2 border-t border-zinc-800 flex justify-between items-center">
                    <span className="text-xs font-bold text-white">Nuevo precio promocional:</span>
                    <span className="text-base font-extrabold font-mono text-accent">
                      {formatCurrency(finalPrice)}
                    </span>
                  </div>
                </div>
              );
            })()}

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDiscountModalProduct(null)}
                className="px-4 py-2 text-xs text-zinc-400 hover:text-white transition"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isApplyingDiscount}
                onClick={handleApplyDiscount}
                className="px-5 py-2.5 bg-accent hover:bg-accent-hover text-black font-bold text-xs rounded-xl transition shadow-md shadow-accent/20 flex items-center gap-1.5"
              >
                <Percent className="w-3.5 h-3.5" />
                <span>{isApplyingDiscount ? 'Aplicando...' : `Aplicar ${discountPercentage}% OFF`}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Pausar Producto en Sucursal */}
      {pauseModalProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-[#18181B] border border-zinc-800 w-full max-w-lg rounded-3xl p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center text-orange-400">
                  <PauseCircle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">Pausar Producto por Local</h3>
                  <p className="text-xs text-zinc-400">Control de disponibilidad y stock</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPauseModalProduct(null)}
                className="p-1.5 rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-zinc-900/80 border border-zinc-800 rounded-2xl p-3.5 flex items-center gap-3">
              <div className="relative w-12 h-12 rounded-xl overflow-hidden bg-zinc-800 flex-shrink-0">
                {pauseModalProduct.image_url ? (
                  <Image
                    src={pauseModalProduct.image_url}
                    alt={pauseModalProduct.name}
                    fill
                    className="object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-zinc-500">
                    <Utensils className="w-5 h-5" />
                  </div>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <h4 className="font-bold text-white text-sm truncate">{pauseModalProduct.name}</h4>
                <p className="text-xs text-zinc-400">
                  ¿En qué sucursal deseas pausar o reanudar este producto?
                </p>
              </div>
            </div>

            {branches.length === 0 ? (
              <div className="py-8 text-center bg-zinc-900/50 border border-dashed border-zinc-800 rounded-2xl p-6 space-y-2">
                <Store className="w-8 h-8 text-zinc-500 mx-auto" />
                <p className="text-xs font-semibold text-white">No tenés sucursales creadas aún</p>
                <p className="text-[11px] text-zinc-400 max-w-xs mx-auto">
                  Para pausar platos por local, primero creá una sucursal en la pestaña &apos;Sucursales&apos;.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {/* Bulk actions */}
                <div className="flex items-center justify-between pb-1 border-b border-zinc-800/80">
                  <span className="text-xs font-semibold text-zinc-400">Acción global:</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isUpdatingPause}
                      onClick={() => handleBulkBranchAvailability(pauseModalProduct.id, false)}
                      className="px-2.5 py-1 text-[11px] font-semibold bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 rounded-lg transition"
                    >
                      Pausar en todas
                    </button>
                    <button
                      type="button"
                      disabled={isUpdatingPause}
                      onClick={() => handleBulkBranchAvailability(pauseModalProduct.id, true)}
                      className="px-2.5 py-1 text-[11px] font-semibold bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/20 rounded-lg transition"
                    >
                      Reanudar en todas
                    </button>
                  </div>
                </div>

                {/* Branch list */}
                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {branches.map((b) => {
                    const state = getBranchProductState(pauseModalProduct.id, b.id);
                    const isAvailable = state.is_available;

                    return (
                      <div
                        key={b.id}
                        className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-3 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-xs text-white truncate">{b.name}</span>
                            {isAvailable ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                                Disponible
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-orange-500/10 text-orange-400 border border-orange-500/20">
                                Pausado
                              </span>
                            )}
                          </div>
                          {b.address && (
                            <p className="text-[11px] text-zinc-500 truncate mt-0.5">{b.address}</p>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            handleSetBranchAvailability(pauseModalProduct.id, b.id, !isAvailable)
                          }
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
                            isAvailable
                              ? 'bg-orange-500/20 hover:bg-orange-500/30 text-orange-400 border border-orange-500/30'
                              : 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 border border-emerald-500/30'
                          }`}
                        >
                          {isAvailable ? (
                            <>
                              <Pause className="w-3 h-3" />
                              <span>Pausar</span>
                            </>
                          ) : (
                            <>
                              <Play className="w-3 h-3" />
                              <span>Reanudar</span>
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setPauseModalProduct(null)}
                className="px-5 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-white font-bold text-xs rounded-xl transition"
              >
                Listo
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Eliminar Producto por Completo */}
      {deleteModalProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-[#18181B] border border-zinc-800 w-full max-w-md rounded-3xl p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">¿Eliminar por completo?</h3>
                  <p className="text-xs text-rose-400 font-semibold">Acción definitiva e irreversible</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDeleteModalProduct(null)}
                className="p-1.5 rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-rose-500/10 border border-rose-500/20 rounded-2xl p-4 flex gap-3 text-xs text-rose-300">
              <AlertTriangle className="w-5 h-5 text-rose-400 flex-shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                Estás por eliminar <strong className="text-white">&quot;{deleteModalProduct.name}&quot;</strong>{' '}
                por completo. Se borrará del catálogo centralizado y de todas las sucursales asociadas. Los clientes no podrán volver a verlo ni pedirlo.
              </p>
            </div>

            {/* Product Summary */}
            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-3.5 flex items-center gap-3">
              <div className="relative w-12 h-12 rounded-xl overflow-hidden bg-zinc-800 flex-shrink-0">
                {deleteModalProduct.image_url ? (
                  <Image
                    src={deleteModalProduct.image_url}
                    alt={deleteModalProduct.name}
                    fill
                    className="object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-zinc-500">
                    <Utensils className="w-5 h-5" />
                  </div>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <h4 className="font-bold text-white text-sm truncate">{deleteModalProduct.name}</h4>
                <p className="text-xs font-mono text-accent">
                  {formatCurrency(deleteModalProduct.base_price)}
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDeleteModalProduct(null)}
                className="px-4 py-2 text-xs text-zinc-400 hover:text-white transition"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isDeletingProduct}
                onClick={handleConfirmDeleteProduct}
                className="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-xl transition shadow-md shadow-rose-600/20 flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isDeletingProduct ? 'Eliminando...' : 'Eliminar por completo'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
