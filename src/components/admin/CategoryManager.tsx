'use client';

import React, { useState } from 'react';
import { Plus, Edit2, Trash2, ArrowUp, ArrowDown, Check, Tag } from 'lucide-react';
import { Category } from '@/types/database';
import { createClient } from '@/lib/supabase/client';
import { isValidUUID, generateUUID } from '@/lib/utils/format';

interface CategoryManagerProps {
  businessId: string;
  categories: Category[];
  onUpdateCategories: (categories: Category[]) => void;
}

export default function CategoryManager({
  businessId,
  categories,
  onUpdateCategories,
}: CategoryManagerProps) {
  const [newCatName, setNewCatName] = useState('');
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Add new category
  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;

    setIsSaving(true);
    const maxSort = categories.reduce((max, c) => Math.max(max, c.sort_order || 0), 0);
    const newCategoryPayload = {
      business_id: businessId,
      name: newCatName.trim(),
      sort_order: maxSort + 1,
    };

    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('categories')
        .insert(newCategoryPayload)
        .select()
        .single();

      if (data) {
        onUpdateCategories([...categories, data]);
      } else {
        const mockNew: Category = {
          ...newCategoryPayload,
          id: generateUUID(),
          created_at: new Date().toISOString(),
        };
        onUpdateCategories([...categories, mockNew]);
      }
      setNewCatName('');
    } catch (err) {
      console.warn('Category insert notice:', err);
    } finally {
      setIsSaving(false);
    }
  };

  // Edit category
  const handleStartEdit = (cat: Category) => {
    setEditingCatId(cat.id);
    setEditingName(cat.name);
  };

  const handleSaveEdit = async (catId: string) => {
    if (!editingName.trim()) return;

    const updated = categories.map((c) =>
      c.id === catId ? { ...c, name: editingName.trim() } : c
    );
    onUpdateCategories(updated);
    setEditingCatId(null);

    if (isValidUUID(catId)) {
      try {
        const supabase = createClient();
        await supabase.from('categories').update({ name: editingName.trim() }).eq('id', catId);
      } catch (err) {
        console.warn('Category update notice:', err);
      }
    }
  };

  // Delete category
  const handleDeleteCategory = async (catId: string) => {
    const updated = categories.filter((c) => c.id !== catId);
    onUpdateCategories(updated);

    if (isValidUUID(catId)) {
      try {
        const supabase = createClient();
        await supabase.from('categories').delete().eq('id', catId);
      } catch (err) {
        console.warn('Category delete notice:', err);
      }
    }
  };

  // Move category up/down in sort order
  const handleMove = async (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= categories.length) return;

    const reordered = [...categories];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIndex, 0, moved);

    // Update sort_order numbers
    const updated = reordered.map((cat, idx) => ({
      ...cat,
      sort_order: idx + 1,
    }));

    onUpdateCategories(updated);

    try {
      const supabase = createClient();
      for (const cat of updated) {
        if (isValidUUID(cat.id)) {
          await supabase
            .from('categories')
            .update({ sort_order: cat.sort_order })
            .eq('id', cat.id);
        }
      }
    } catch (err) {
      console.warn('Reorder categories notice:', err);
    }
  };

  return (
    <div className="bg-[#18181B] border border-zinc-800 rounded-3xl p-6 shadow-xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Tag className="w-5 h-5 text-accent" />
            Gestión de Categorías del Menú
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            Crea, renombra y ordena las secciones que verán tus clientes en el menú digital (ej: Hamburguesas, Acompañamientos, Bebidas).
          </p>
        </div>
      </div>

      {/* Add Category Form */}
      <form onSubmit={handleAddCategory} className="flex gap-2.5">
        <input
          type="text"
          required
          placeholder="Nombre de la nueva categoría (ej: Postres, Cafetería, Combos)"
          value={newCatName}
          onChange={(e) => setNewCatName(e.target.value)}
          className="flex-1 bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-accent transition"
        />
        <button
          type="submit"
          disabled={isSaving || !newCatName.trim()}
          className="px-5 py-2.5 bg-accent hover:bg-accent-hover text-black font-bold text-xs rounded-xl transition flex items-center gap-1.5 shadow-md shadow-accent/20 disabled:opacity-50"
        >
          <Plus className="w-4 h-4" />
          <span>Agregar Categoría</span>
        </button>
      </form>

      {/* Categories List */}
      <div className="divide-y divide-zinc-800/80 border border-zinc-800/90 rounded-2xl overflow-hidden bg-zinc-900/40">
        {categories.length === 0 ? (
          <div className="p-6 text-center text-xs text-zinc-500">
            No hay categorías creadas todavía. Crea la primera arriba.
          </div>
        ) : (
          categories.map((cat, index) => {
            const isEditing = editingCatId === cat.id;

            return (
              <div
                key={cat.id}
                className="p-3.5 flex items-center justify-between gap-3 hover:bg-zinc-900/60 transition"
              >
                <div className="flex items-center gap-3 flex-1">
                  <span className="w-6 h-6 rounded-lg bg-zinc-800 text-zinc-400 font-mono text-[11px] font-bold flex items-center justify-center flex-shrink-0">
                    {index + 1}
                  </span>

                  {isEditing ? (
                    <div className="flex items-center gap-2 flex-1">
                      <input
                        type="text"
                        value={editingName}
                        onChange={(e) => setEditingName(e.target.value)}
                        className="flex-1 bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-accent font-medium"
                        autoFocus
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveEdit(cat.id)}
                        className="p-1.5 rounded-lg bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30 transition"
                        title="Guardar nombre"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <span className="text-sm font-bold text-zinc-200">{cat.name}</span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  {/* Reorder Buttons */}
                  <button
                    type="button"
                    onClick={() => handleMove(index, 'up')}
                    disabled={index === 0}
                    className="p-1.5 rounded-lg bg-zinc-800 text-zinc-400 hover:text-white disabled:opacity-20 transition"
                    title="Mover arriba"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMove(index, 'down')}
                    disabled={index === categories.length - 1}
                    className="p-1.5 rounded-lg bg-zinc-800 text-zinc-400 hover:text-white disabled:opacity-20 transition"
                    title="Mover abajo"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>

                  {/* Edit / Delete Buttons */}
                  {!isEditing && (
                    <button
                      type="button"
                      onClick={() => handleStartEdit(cat)}
                      className="p-1.5 rounded-lg bg-zinc-800 text-zinc-300 hover:text-white hover:bg-zinc-700 transition"
                      title="Editar nombre"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDeleteCategory(cat.id)}
                    className="p-1.5 rounded-lg bg-zinc-800 text-red-400 hover:bg-red-500/20 transition"
                    title="Eliminar categoría"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
