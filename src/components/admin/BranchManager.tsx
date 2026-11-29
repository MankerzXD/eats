'use client';

import React, { useState } from 'react';
import { Plus, Edit2, Trash2, AlertTriangle, Check, MapPin, Phone, Power, Bike, Store, UtensilsCrossed, ExternalLink } from 'lucide-react';
import { Branch } from '@/types/database';
import dynamic from 'next/dynamic';
import { createClient } from '@/lib/supabase/client';
import { getGoogleMapsUrl } from '@/lib/utils/geo';
import { isValidUUID, generateUUID } from '@/lib/utils/format';

const LocationPickerMap = dynamic(
  () => import('@/components/map/LocationPickerMap'),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-56 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-500 animate-pulse text-xs">
        Cargando mapa...
      </div>
    ),
  }
);

interface BranchManagerProps {
  businessId: string;
  initialBranches: Branch[];
  onUpdateBranches?: (branches: Branch[]) => void;
}

export default function BranchManager({
  businessId,
  initialBranches,
  onUpdateBranches,
}: BranchManagerProps) {
  const [branches, setBranches] = useState<Branch[]>(initialBranches);
  const [editingBranch, setEditingBranch] = useState<Partial<Branch> | null>(null);
  const [branchToDelete, setBranchToDelete] = useState<Branch | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const handleStartCreate = () => {
    setEditingBranch({
      business_id: businessId,
      name: '',
      address: '',
      lat: -34.5842,
      lng: -58.4328,
      phone: '',
      is_active: true,
      enable_delivery: true,
      enable_takeaway: true,
      enable_dine_in: true,
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBranch || !editingBranch.name || !editingBranch.address) return;

    setIsSaving(true);
    try {
      const supabase = createClient();
      if (editingBranch.id) {
        // Update in Supabase if valid UUID
        if (isValidUUID(editingBranch.id)) {
          const { error } = await supabase
            .from('branches')
            .update({
              name: editingBranch.name,
              address: editingBranch.address,
              lat: editingBranch.lat,
              lng: editingBranch.lng,
              phone: editingBranch.phone,
              is_active: editingBranch.is_active,
              enable_delivery: editingBranch.enable_delivery,
              enable_takeaway: editingBranch.enable_takeaway,
              enable_dine_in: editingBranch.enable_dine_in,
              updated_at: new Date().toISOString(),
            })
            .eq('id', editingBranch.id);

          if (error) {
            console.warn('Supabase branch update notice:', error);
          }
        }

        setBranches((prev) => {
          const next = prev.map((b) => (b.id === editingBranch.id ? ({ ...b, ...editingBranch } as Branch) : b));
          onUpdateBranches?.(next);
          return next;
        });
      } else {
        // Insert
        const newBranchPayload = {
          ...editingBranch,
          business_id: businessId,
        };

        let insertedData: Branch | null = null;
        if (isValidUUID(businessId)) {
          const { data, error } = await supabase
            .from('branches')
            .insert(newBranchPayload)
            .select()
            .single();

          if (data) {
            insertedData = data;
          } else if (error) {
            console.warn('Supabase branch insert fallback notice:', error);
          }
        }

        if (insertedData) {
          setBranches((prev) => {
            const next = [...prev, insertedData!];
            onUpdateBranches?.(next);
            return next;
          });
        } else {
          // Mock append with valid UUID
          const mockNew = {
            ...newBranchPayload,
            id: generateUUID(),
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          } as Branch;
          setBranches((prev) => {
            const next = [...prev, mockNew];
            onUpdateBranches?.(next);
            return next;
          });
        }
      }
      setEditingBranch(null);
    } catch (err) {
      console.error('Error saving branch:', err);
    } finally {
      setIsSaving(false);
    }
  };

  const toggleBranchActive = async (branch: Branch) => {
    const updated = !branch.is_active;
    setBranches((prev) => {
      const next = prev.map((b) => (b.id === branch.id ? { ...b, is_active: updated } : b));
      onUpdateBranches?.(next);
      return next;
    });

    if (isValidUUID(branch.id)) {
      try {
        const supabase = createClient();
        await supabase.from('branches').update({ is_active: updated }).eq('id', branch.id);
      } catch (err) {
        console.warn('Update branch status error:', err);
      }
    }
  };

  const handleConfirmDelete = async () => {
    if (!branchToDelete) return;
    setIsDeleting(true);
    setDeleteError(null);

    try {
      // Only invoke Supabase if the ID is a valid database UUID
      if (isValidUUID(branchToDelete.id)) {
        const supabase = createClient();
        const { error } = await supabase
          .from('branches')
          .delete()
          .eq('id', branchToDelete.id);

        if (error) {
          console.error('Error deleting branch from Supabase:', error);
          // Error code 23503 is foreign key violation (e.g. orders table ON DELETE RESTRICT)
          if (
            error.code === '23503' ||
            error.message?.includes('violates foreign key') ||
            error.message?.includes('RESTRICT')
          ) {
            setDeleteError(
              'No se puede borrar este local porque tiene pedidos históricos registrados en el sistema. Para que no reciba nuevos pedidos ni aparezca en la tienda, podés pausarlo / desactivarlo.'
            );
            setIsDeleting(false);
            return;
          }

          // If code 22P02 (invalid input syntax for type uuid), it is a mock/legacy id: clean up locally
          if (error.code === '22P02' || error.message?.includes('invalid input syntax')) {
            console.warn('Branch was not in DB format, removed locally.');
          } else {
            setDeleteError(`Error al borrar la sucursal: ${error.message}`);
            setIsDeleting(false);
            return;
          }
        }
      }

      // Success or local-only: remove from state
      setBranches((prev) => {
        const next = prev.filter((b) => b.id !== branchToDelete.id);
        onUpdateBranches?.(next);
        return next;
      });
      setBranchToDelete(null);
    } catch (err: any) {
      console.error('Unexpected error deleting branch:', err);
      setDeleteError(err?.message || 'Ocurrió un error inesperado al intentar borrar el local.');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <MapPin className="w-5 h-5 text-accent" />
            Gestión de Sucursales y Canales
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            Configurá la ubicación de cada local y encendé o apagá Delivery, Retiro y Salón independientemente.
          </p>
        </div>

        <button
          onClick={handleStartCreate}
          className="px-4 py-2 bg-accent hover:bg-accent-hover text-black font-bold text-xs rounded-xl flex items-center gap-1.5 transition shadow-md shadow-accent/20"
        >
          <Plus className="w-4 h-4" />
          Nueva Sucursal
        </button>
      </div>

      {/* Branches List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {branches.map((b) => (
          <div
            key={b.id}
            className="bg-[#18181B] border border-zinc-800 rounded-3xl p-5 space-y-4 shadow-xl relative overflow-hidden"
          >
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-white text-base">{b.name}</h3>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      b.is_active
                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                        : 'bg-zinc-800 text-zinc-500 border border-zinc-700'
                    }`}
                  >
                    {b.is_active ? 'Activa' : 'Pausada'}
                  </span>
                </div>
                <a
                  href={getGoogleMapsUrl(b.address, b.lat, b.lng)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-zinc-400 hover:text-accent mt-1 flex items-center gap-1 group underline decoration-zinc-700 hover:decoration-accent transition"
                  title="Ver en Google Maps"
                >
                  <MapPin className="w-3.5 h-3.5 text-accent flex-shrink-0 group-hover:scale-110 transition-transform" />
                  <span>{b.address}</span>
                  <ExternalLink className="w-2.5 h-2.5 text-zinc-500 group-hover:text-accent flex-shrink-0" />
                </a>
                {b.phone && (
                  <p className="text-xs text-zinc-400 mt-0.5 flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5 text-zinc-500 flex-shrink-0" />
                    <span>{b.phone}</span>
                  </p>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setEditingBranch(b)}
                  aria-label="Editar sucursal"
                  title="Editar sucursal"
                  className="w-8 h-8 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 flex items-center justify-center transition"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => toggleBranchActive(b)}
                  aria-label="Pausar o activar sucursal"
                  title={b.is_active ? 'Pausar sucursal' : 'Activar sucursal'}
                  className={`w-8 h-8 rounded-xl flex items-center justify-center transition ${
                    b.is_active
                      ? 'bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20'
                      : 'bg-zinc-800 text-zinc-500 hover:text-zinc-300'
                  }`}
                >
                  <Power className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => {
                    setBranchToDelete(b);
                    setDeleteError(null);
                  }}
                  aria-label="Eliminar sucursal"
                  title="Eliminar sucursal"
                  className="w-8 h-8 rounded-xl bg-zinc-800 hover:bg-rose-500/20 text-zinc-400 hover:text-rose-400 flex items-center justify-center transition"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Modalities summary */}
            <div className="pt-2 border-t border-zinc-800 flex items-center gap-2">
              <span
                className={`px-2.5 py-1 rounded-full text-[11px] font-medium flex items-center gap-1 border ${
                  b.enable_delivery
                    ? 'bg-accent/10 border-accent/30 text-accent'
                    : 'bg-zinc-900 border-zinc-800 text-zinc-600 line-through'
                }`}
              >
                <Bike className="w-3 h-3" /> Delivery
              </span>
              <span
                className={`px-2.5 py-1 rounded-full text-[11px] font-medium flex items-center gap-1 border ${
                  b.enable_takeaway
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                    : 'bg-zinc-900 border-zinc-800 text-zinc-600 line-through'
                }`}
              >
                <Store className="w-3 h-3" /> Retiro
              </span>
              <span
                className={`px-2.5 py-1 rounded-full text-[11px] font-medium flex items-center gap-1 border ${
                  b.enable_dine_in
                    ? 'bg-blue-500/10 border-blue-500/30 text-blue-400'
                    : 'bg-zinc-900 border-zinc-800 text-zinc-600 line-through'
                }`}
              >
                <UtensilsCrossed className="w-3 h-3" /> Salón
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Edit / Create Modal */}
      {editingBranch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-[#18181B] border border-zinc-800 w-full max-w-lg rounded-3xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-bold text-white mb-4">
              {editingBranch.id ? 'Editar Sucursal' : 'Nueva Sucursal'}
            </h3>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-zinc-300 block mb-1">
                  Nombre de la Sucursal
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej: Sucursal Palermo Hollywood"
                  value={editingBranch.name || ''}
                  onChange={(e) => setEditingBranch({ ...editingBranch, name: e.target.value })}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-accent"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-zinc-300 block mb-1">
                  Dirección
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej: Humboldt 1980, Palermo, CABA"
                  value={editingBranch.address || ''}
                  onChange={(e) => setEditingBranch({ ...editingBranch, address: e.target.value })}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-accent"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-zinc-300 block mb-1">
                  Teléfono / WhatsApp de la Sucursal
                </label>
                <input
                  type="text"
                  placeholder="+54 11 5555-1234"
                  value={editingBranch.phone || ''}
                  onChange={(e) => setEditingBranch({ ...editingBranch, phone: e.target.value })}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-accent"
                />
              </div>

              {/* Map coordinate picker */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-300 block">
                  Ubicación en el Mapa (Coordenadas de despacho)
                </label>
                <LocationPickerMap
                  lat={editingBranch.lat || -34.5842}
                  lng={editingBranch.lng || -58.4328}
                  onLocationChange={(newLat, newLng) =>
                    setEditingBranch({ ...editingBranch, lat: newLat, lng: newLng })
                  }
                  heightClass="h-44"
                />
              </div>

              {/* Modality Toggles */}
              <div className="pt-2 border-t border-zinc-800 space-y-2">
                <span className="text-xs font-semibold text-zinc-300 block">
                  Modalidades Habilitadas en este Local:
                </span>
                <div className="flex flex-wrap gap-3">
                  <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editingBranch.enable_delivery ?? true}
                      onChange={(e) =>
                        setEditingBranch({ ...editingBranch, enable_delivery: e.target.checked })
                      }
                      className="rounded bg-zinc-900 border-zinc-700 text-accent focus:ring-0"
                    />
                    <span>Delivery</span>
                  </label>

                  <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editingBranch.enable_takeaway ?? true}
                      onChange={(e) =>
                        setEditingBranch({ ...editingBranch, enable_takeaway: e.target.checked })
                      }
                      className="rounded bg-zinc-900 border-zinc-700 text-accent focus:ring-0"
                    />
                    <span>Retiro en Local</span>
                  </label>

                  <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editingBranch.enable_dine_in ?? true}
                      onChange={(e) =>
                        setEditingBranch({ ...editingBranch, enable_dine_in: e.target.checked })
                      }
                      className="rounded bg-zinc-900 border-zinc-700 text-accent focus:ring-0"
                    />
                    <span>Consumo en Salón</span>
                  </label>
                </div>
              </div>

              <div className="pt-4 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditingBranch(null)}
                  className="px-4 py-2 text-xs text-zinc-400 hover:text-white transition"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2.5 bg-accent hover:bg-accent-hover text-black font-bold text-xs rounded-xl transition shadow-md shadow-accent/20"
                >
                  {isSaving ? 'Guardando...' : 'Guardar Sucursal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Delete Confirmation Modal */}
      {branchToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="bg-[#18181B] border border-zinc-800 w-full max-w-md rounded-3xl p-6 shadow-2xl space-y-5">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-500 flex-shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">¿Eliminar sucursal?</h3>
                <p className="text-xs text-zinc-400 mt-1">
                  ¿Estás seguro de que querés borrar <span className="font-semibold text-white">"{branchToDelete.name}"</span>?
                </p>
              </div>
            </div>

            <div className="p-3.5 bg-rose-500/5 border border-rose-500/20 rounded-2xl text-xs space-y-1">
              <p className="font-semibold text-rose-400 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" /> Acción irreversible
              </p>
              <p className="text-[11px] text-zinc-400 leading-relaxed">
                Esta acción eliminará el local de tu panel, su ubicación de despacho y la configuración de canales (Delivery, Retiro y Salón).
              </p>
            </div>

            {deleteError && (
              <div className="p-3.5 bg-amber-500/10 border border-amber-500/20 rounded-2xl text-xs text-amber-300 space-y-2">
                <p className="leading-relaxed">{deleteError}</p>
                <button
                  type="button"
                  onClick={() => {
                    toggleBranchActive(branchToDelete);
                    setBranchToDelete(null);
                    setDeleteError(null);
                  }}
                  className="inline-block text-[11px] font-bold text-accent underline hover:text-white"
                >
                  Pausar / Desactivar sucursal en su lugar
                </button>
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => {
                  setBranchToDelete(null);
                  setDeleteError(null);
                }}
                className="px-4 py-2 text-xs font-semibold text-zinc-400 hover:text-white transition disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="px-4 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 transition shadow-lg shadow-rose-600/20 disabled:opacity-50"
              >
                {isDeleting ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                    <span>Eliminando...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Sí, eliminar sucursal</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
