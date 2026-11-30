'use client';

import React, { useState, useEffect } from 'react';
import {
  Plus,
  Edit2,
  Trash2,
  AlertTriangle,
  Check,
  MapPin,
  Phone,
  Power,
  Bike,
  Store,
  UtensilsCrossed,
  ExternalLink,
  Search,
  Loader2,
} from 'lucide-react';
import { Branch } from '@/types/database';
import dynamic from 'next/dynamic';
import { createClient } from '@/lib/supabase/client';
import { getGoogleMapsUrl, geocodeAddress, GeocodeResult } from '@/lib/utils/geo';
import { isValidUUID, generateUUID } from '@/lib/utils/format';
import { recordDeletedBranchId, getDeletedBranchIds } from '@/lib/mockData';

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
  businessSlug?: string;
  initialBranches: Branch[];
  onUpdateBranches?: (branches: Branch[]) => void;
}

export default function BranchManager({
  businessId,
  businessSlug,
  initialBranches,
  onUpdateBranches,
}: BranchManagerProps) {
  const [branches, setBranches] = useState<Branch[]>(() => {
    const deleted = getDeletedBranchIds(businessId, businessSlug);
    return initialBranches.filter((b) => !deleted.includes(b.id));
  });
  const [editingBranch, setEditingBranch] = useState<Partial<Branch> | null>(null);
  const [branchToDelete, setBranchToDelete] = useState<Branch | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const deleted = getDeletedBranchIds(businessId, businessSlug);
    setBranches(initialBranches.filter((b) => !deleted.includes(b.id)));
  }, [initialBranches, businessId, businessSlug]);

  // Auto-geocoding state
  const [isSearchingAddress, setIsSearchingAddress] = useState(false);
  const [addressSuggestions, setAddressSuggestions] = useState<GeocodeResult[]>([]);
  const [searchTimeout, setSearchTimeout] = useState<NodeJS.Timeout | null>(null);
  const [geocodedSuccessNotice, setGeocodedSuccessNotice] = useState<string | null>(null);

  // Sync branches from initialBranches and filter out locally deleted ones
  useEffect(() => {
    try {
      const key = `mankerz_deleted_branches_${businessId}`;
      const deletedIds = JSON.parse(localStorage.getItem(key) || '[]');
      const filtered = initialBranches.filter((b) => !deletedIds.includes(b.id));
      setBranches(filtered);
    } catch {
      setBranches(initialBranches);
    }
  }, [initialBranches, businessId]);

  const handleStartCreate = () => {
    setAddressSuggestions([]);
    setGeocodedSuccessNotice(null);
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

  // Automatic geocoding on typing address
  const handleAddressChange = (val: string) => {
    if (!editingBranch) return;
    setEditingBranch({ ...editingBranch, address: val });
    setGeocodedSuccessNotice(null);

    if (searchTimeout) clearTimeout(searchTimeout);

    if (!val || val.trim().length < 4) {
      setAddressSuggestions([]);
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearchingAddress(true);
      try {
        const results = await geocodeAddress(val);
        setAddressSuggestions(results);
        if (results.length > 0) {
          const top = results[0];
          setEditingBranch((prev) =>
            prev ? { ...prev, lat: top.lat, lng: top.lng } : null
          );
          setGeocodedSuccessNotice(top.display_name);
        }
      } catch (err) {
        console.warn('Geocoding error:', err);
      } finally {
        setIsSearchingAddress(false);
      }
    }, 600);

    setSearchTimeout(timer);
  };

  const handleSelectSuggestion = (suggestion: GeocodeResult) => {
    if (!editingBranch) return;
    setEditingBranch({
      ...editingBranch,
      address: suggestion.display_name,
      lat: suggestion.lat,
      lng: suggestion.lng,
    });
    setAddressSuggestions([]);
    setGeocodedSuccessNotice(suggestion.display_name);
  };

  const handleManualSearch = async () => {
    if (!editingBranch?.address || editingBranch.address.trim().length < 3) return;
    setIsSearchingAddress(true);
    try {
      const results = await geocodeAddress(editingBranch.address);
      setAddressSuggestions(results);
      if (results.length > 0) {
        const top = results[0];
        setEditingBranch((prev) =>
          prev ? { ...prev, lat: top.lat, lng: top.lng } : null
        );
        setGeocodedSuccessNotice(top.display_name);
      }
    } finally {
      setIsSearchingAddress(false);
    }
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

    const branchId = branchToDelete.id;

    try {
      // 1. Cascaded cleanup in Supabase if valid database UUID
      if (isValidUUID(branchId)) {
        const supabase = createClient();
        // Remove referencing child records first so foreign key constraints don't block deletion
        try {
          await supabase.from('orders').delete().eq('branch_id', branchId);
          await supabase.from('delivery_routes').delete().eq('branch_id', branchId);
          await supabase.from('branch_products').delete().eq('branch_id', branchId);
          await supabase.from('staff_members').delete().eq('branch_id', branchId);
        } catch (childErr) {
          console.warn('Child records cleanup notice:', childErr);
        }

        const { error } = await supabase
          .from('branches')
          .delete()
          .eq('id', branchId);

        if (error) {
          console.warn('Supabase branch delete notice:', error.message);
        }
      }
    } catch (err: any) {
      console.warn('Unexpected error deleting branch from DB:', err);
    } finally {
      // 2. ALWAYS remove from local state and trigger parent update
      setBranches((prev) => {
        const next = prev.filter((b) => b.id !== branchId);
        onUpdateBranches?.(next);
        return next;
      });

      // 3. Persist deletion in localStorage so it never resurrects in admin, staff (KDS), storefront or delivery
      recordDeletedBranchId(branchId, businessId, businessSlug);

      setIsDeleting(false);
      setBranchToDelete(null);
      setDeleteError(null);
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
        {branches.length === 0 ? (
          <div className="col-span-1 md:col-span-2 py-12 text-center bg-[#18181B] border border-dashed border-zinc-800 rounded-3xl p-8 space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center mx-auto text-zinc-500">
              <MapPin className="w-5 h-5 text-accent" />
            </div>
            <div>
              <p className="text-sm font-bold text-white">No tenés sucursales creadas todavía</p>
              <p className="text-xs text-zinc-400 mt-0.5">
                Creá tu primera sucursal para activar el mapa de entregas y los canales de venta.
              </p>
            </div>
            <button
              onClick={handleStartCreate}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-accent hover:bg-accent-hover text-black font-bold text-xs rounded-xl transition shadow-md shadow-accent/20"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Crear Primera Sucursal</span>
            </button>
          </div>
        ) : (
          branches.map((b) => (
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
        ))
      )}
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
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-zinc-300">
                    Dirección del Local
                  </label>
                  {isSearchingAddress && (
                    <span className="text-[11px] text-accent flex items-center gap-1 animate-pulse">
                      <Loader2 className="w-3 h-3 animate-spin" /> Buscando coordenadas...
                    </span>
                  )}
                </div>
                <div className="relative">
                  <input
                    type="text"
                    required
                    placeholder="Ej: Humboldt 1980, Palermo, CABA"
                    value={editingBranch.address || ''}
                    onChange={(e) => handleAddressChange(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleManualSearch();
                      }
                    }}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-3.5 pr-24 py-2.5 text-xs text-white focus:outline-none focus:border-accent"
                  />
                  <button
                    type="button"
                    onClick={handleManualSearch}
                    disabled={isSearchingAddress}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 px-2.5 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-[11px] font-semibold rounded-lg flex items-center gap-1 transition"
                    title="Buscar dirección en mapa"
                  >
                    <Search className="w-3 h-3 text-accent" />
                    <span>Ubicar</span>
                  </button>

                  {/* Suggestions Dropdown */}
                  {addressSuggestions.length > 0 && (
                    <div className="absolute left-0 right-0 top-full mt-1.5 bg-zinc-900 border border-zinc-700 rounded-2xl shadow-2xl z-30 overflow-hidden divide-y divide-zinc-800 max-h-48 overflow-y-auto">
                      <div className="px-3 py-1.5 text-[10px] uppercase font-bold text-zinc-400 bg-zinc-950/80">
                        Sugerencias (tocá una para mover el pin):
                      </div>
                      {addressSuggestions.map((s, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleSelectSuggestion(s)}
                          className="w-full text-left px-3 py-2 text-xs text-zinc-200 hover:bg-accent/15 hover:text-white transition flex items-start gap-2 group"
                        >
                          <MapPin className="w-3.5 h-3.5 text-accent flex-shrink-0 mt-0.5 group-hover:scale-110 transition-transform" />
                          <span className="truncate">{s.display_name}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {geocodedSuccessNotice && (
                  <div className="mt-1.5 p-2 bg-emerald-500/10 border border-emerald-500/20 rounded-xl flex items-center gap-2 text-[11px] text-emerald-300 animate-in fade-in">
                    <Check className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
                    <span className="truncate">Pin ubicado automáticamente en: <b>{geocodedSuccessNotice}</b></span>
                  </div>
                )}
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
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-zinc-300 block">
                    Ubicación en el Mapa (Coordenadas de despacho)
                  </label>
                  <span className="font-mono text-[10px] text-accent font-semibold bg-zinc-900 border border-zinc-800 px-2 py-0.5 rounded-full">
                    {editingBranch.lat?.toFixed(4)}, {editingBranch.lng?.toFixed(4)}
                  </span>
                </div>
                <p className="text-[11px] text-zinc-400">
                  El pin se mueve solo al escribir la dirección o podés arrastrarlo para afinar la entrada.
                </p>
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
