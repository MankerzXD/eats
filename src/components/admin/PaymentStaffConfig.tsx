'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  CreditCard,
  Building2,
  Palette,
  Shield,
  UserPlus,
  Check,
  Trash2,
  Mail,
  Loader2,
  AlertCircle,
  KeyRound,
  MapPin,
} from 'lucide-react';
import { Business, Branch } from '@/types/database';
import { createClient } from '@/lib/supabase/client';
import { isValidUUID } from '@/lib/utils/format';

interface StaffRow {
  id: string;
  business_id: string;
  branch_id: string | null;
  user_id: string;
  role: 'staff' | 'driver';
  email: string;
  created_at?: string;
}

interface PaymentStaffConfigProps {
  business: Business;
  branches?: Branch[];
  onUpdateBusiness: (updated: Business) => void;
}

export default function PaymentStaffConfig({
  business,
  branches = [],
  onUpdateBusiness,
}: PaymentStaffConfigProps) {
  const [mpToken, setMpToken] = useState(business.mp_access_token || '');
  const [alias, setAlias] = useState(business.transfer_alias || '');
  const [cbu, setCbu] = useState(business.transfer_cbu || '');
  const [accentColor, setAccentColor] = useState(business.accent_color || '#FACC15');
  const [isSaving, setIsSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  // Real Staff & Delivery state
  const [staffEmail, setStaffEmail] = useState('');
  const [staffRole, setStaffRole] = useState<'staff' | 'driver'>('staff');
  const [staffBranchId, setStaffBranchId] = useState<string>('');
  const [staffList, setStaffList] = useState<StaffRow[]>([]);
  const [isLoadingStaff, setIsLoadingStaff] = useState(false);
  const [isAddingStaff, setIsAddingStaff] = useState(false);
  const [removingStaffId, setRemovingStaffId] = useState<string | null>(null);
  const [staffMessage, setStaffMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Sync payment fields when business prop loads from Supabase
  useEffect(() => {
    setMpToken(business.mp_access_token || '');
    setAlias(business.transfer_alias || '');
    setCbu(business.transfer_cbu || '');
    setAccentColor(business.accent_color || '#FACC15');
  }, [business]);

  const fetchStaff = useCallback(async () => {
    if (!business?.id || !isValidUUID(business.id)) {
      setStaffList([]);
      return;
    }

    setIsLoadingStaff(true);
    try {
      const res = await fetch(`/api/staff?businessId=${encodeURIComponent(business.id)}`);
      const data = await res.json();
      if (res.ok && Array.isArray(data.staff)) {
        setStaffList(data.staff);
      }
    } catch (err) {
      console.warn('Error loading staff members:', err);
    } finally {
      setIsLoadingStaff(false);
    }
  }, [business?.id]);

  useEffect(() => {
    fetchStaff();
  }, [fetchStaff]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setSavedSuccess(false);

    try {
      if (isValidUUID(business.id)) {
        const supabase = createClient();
        await supabase
          .from('businesses')
          .update({
            mp_access_token: mpToken,
            transfer_alias: alias,
            transfer_cbu: cbu,
            accent_color: accentColor,
            updated_at: new Date().toISOString(),
          })
          .eq('id', business.id);
      }

      onUpdateBusiness({
        ...business,
        mp_access_token: mpToken,
        transfer_alias: alias,
        transfer_cbu: cbu,
        accent_color: accentColor,
      });

      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (err) {
      console.warn('Update payment notice:', err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = staffEmail.trim().toLowerCase();
    if (!cleanEmail) return;

    setIsAddingStaff(true);
    setStaffMessage(null);

    try {
      const res = await fetch('/api/staff', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessId: business.id,
          email: cleanEmail,
          role: staffRole,
          branchId: staffBranchId || null,
        }),
      });

      const data = await res.json();

      if (!res.ok || data.error) {
        setStaffMessage({
          type: 'error',
          text: data.error || 'No se pudo agregar al miembro del equipo.',
        });
        return;
      }

      if (data.member) {
        setStaffList((prev) => {
          const exists = prev.some((m) => m.id === data.member.id || m.user_id === data.member.user_id);
          if (exists) {
            return prev.map((m) =>
              m.id === data.member.id || m.user_id === data.member.user_id ? data.member : m
            );
          }
          return [data.member, ...prev];
        });
      }

      setStaffEmail('');
      setStaffBranchId('');
      setStaffMessage({
        type: 'success',
        text: data.emailSent
          ? `¡Acceso habilitado! Enviamos un correo a ${cleanEmail} indicando cómo ingresar con código OTP.`
          : `¡Acceso habilitado para ${cleanEmail}! Ya puede ingresar desde /login usando código OTP.`,
      });
    } catch (err: any) {
      setStaffMessage({
        type: 'error',
        text: err.message || 'Error de conexión al guardar el miembro.',
      });
    } finally {
      setIsAddingStaff(false);
    }
  };

  const handleRemoveStaff = async (member: StaffRow) => {
    setRemovingStaffId(member.id);
    setStaffMessage(null);

    try {
      const res = await fetch(
        `/api/staff?id=${encodeURIComponent(member.id)}&businessId=${encodeURIComponent(business.id)}`,
        { method: 'DELETE' }
      );
      const data = await res.json();

      if (!res.ok || data.error) {
        setStaffMessage({
          type: 'error',
          text: data.error || 'No se pudo revocar el acceso.',
        });
        return;
      }

      setStaffList((prev) => prev.filter((m) => m.id !== member.id));
      setStaffMessage({
        type: 'success',
        text: `Se revocó el acceso de ${member.email}.`,
      });
    } catch (err: any) {
      setStaffMessage({
        type: 'error',
        text: err.message || 'Error al revocar el acceso.',
      });
    } finally {
      setRemovingStaffId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Payment and Branding Form */}
      <form onSubmit={handleSave} className="bg-[#18181B] border border-zinc-800 rounded-3xl p-6 shadow-xl space-y-6">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-accent" />
            Configuración de Cobros & Identidad
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            Ingresa tus credenciales de cobro directo y el color de acento de tu marca.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Transfer alias */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-accent" />
              Alias de Transferencia Bancaria / CVU
            </label>
            <input
              type="text"
              placeholder="Ej: mankerz.burger.mp"
              value={alias}
              onChange={(e) => setAlias(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-accent font-mono"
            />
          </div>

          {/* Transfer CBU */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-zinc-300 block">
              CBU o CVU (22 dígitos)
            </label>
            <input
              type="text"
              placeholder="0000003100010001000101"
              value={cbu}
              onChange={(e) => setCbu(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-accent font-mono"
            />
          </div>

          {/* Mercado Pago Token */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-zinc-300 block">
              Mercado Pago Access Token (Producción / Test)
            </label>
            <input
              type="password"
              placeholder="APP_USR-..."
              value={mpToken}
              onChange={(e) => setMpToken(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-accent font-mono"
            />
          </div>

          {/* Accent Color */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
              <Palette className="w-3.5 h-3.5 text-accent" />
              Color de Acento de la Marca
            </label>
            <div className="flex items-center gap-3">
              <input
                type="color"
                value={accentColor}
                onChange={(e) => setAccentColor(e.target.value)}
                className="w-10 h-9 rounded-xl bg-transparent border-0 cursor-pointer"
              />
              <input
                type="text"
                value={accentColor}
                onChange={(e) => setAccentColor(e.target.value)}
                className="w-28 bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white uppercase font-mono"
              />
            </div>
          </div>
        </div>

        <div className="pt-2 flex items-center justify-between border-t border-zinc-800">
          {savedSuccess ? (
            <span className="text-xs text-emerald-400 font-semibold flex items-center gap-1">
              <Check className="w-4 h-4" /> ¡Configuración guardada exitosamente!
            </span>
          ) : (
            <div />
          )}

          <button
            type="submit"
            disabled={isSaving}
            className="px-5 py-2.5 bg-accent hover:bg-accent-hover text-black font-bold text-xs rounded-xl transition shadow-md shadow-accent/20"
          >
            {isSaving ? 'Guardando...' : 'Guardar Cambios'}
          </button>
        </div>
      </form>

      {/* Staff & Roles Management (OTP-based) */}
      <div className="bg-[#18181B] border border-zinc-800 rounded-3xl p-6 shadow-xl space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Shield className="w-5 h-5 text-accent" />
              Equipo de Trabajo & Acceso por Código OTP
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Agregá el correo de tu personal de cocina (KDS) o repartidores. No necesitan contraseña: al ingresar recibirán un código OTP directo en su mail.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-accent/10 border border-accent/20 text-accent text-[11px] font-semibold self-start flex-shrink-0">
            <KeyRound className="w-3.5 h-3.5" />
            Login sin contraseña (OTP)
          </span>
        </div>

        {staffMessage && (
          <div
            className={`p-3 rounded-2xl text-xs flex items-center gap-2 border ${
              staffMessage.type === 'success'
                ? 'bg-emerald-950/50 border-emerald-500/30 text-emerald-300'
                : 'bg-red-950/50 border-red-500/30 text-red-300'
            }`}
          >
            {staffMessage.type === 'success' ? (
              <Check className="w-4 h-4 flex-shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
            )}
            <span>{staffMessage.text}</span>
          </div>
        )}

        <form onSubmit={handleAddStaff} className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
          <div className="md:col-span-5 relative flex items-center">
            <input
              type="email"
              required
              placeholder="correo@empleado.com"
              value={staffEmail}
              onChange={(e) => setStaffEmail(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-9 pr-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-accent"
            />
            <Mail className="w-4 h-4 text-zinc-500 absolute left-3 pointer-events-none" />
          </div>

          <select
            value={staffRole}
            onChange={(e) => setStaffRole(e.target.value as 'staff' | 'driver')}
            className="md:col-span-3 bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2.5 text-xs text-zinc-200 focus:outline-none focus:border-accent"
          >
            <option value="staff">Personal Cocina / Mostrador</option>
            <option value="driver">Repartidor (Cadete)</option>
          </select>

          {branches.length > 0 && (
            <select
              value={staffBranchId}
              onChange={(e) => setStaffBranchId(e.target.value)}
              className="md:col-span-2 bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2.5 text-xs text-zinc-300 focus:outline-none focus:border-accent"
            >
              <option value="">Todas las sucursales</option>
              {branches.map((br) => (
                <option key={br.id} value={br.id}>
                  {br.name}
                </option>
              ))}
            </select>
          )}

          <button
            type="submit"
            disabled={isAddingStaff}
            className={`${
              branches.length > 0 ? 'md:col-span-2' : 'md:col-span-4'
            } px-4 py-2.5 bg-accent hover:bg-accent-hover text-black font-bold text-xs rounded-xl transition flex items-center justify-center gap-1.5 disabled:opacity-50 shadow-md shadow-accent/10`}
          >
            {isAddingStaff ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <UserPlus className="w-3.5 h-3.5" />
            )}
            <span>{isAddingStaff ? 'Guardando...' : 'Agregar'}</span>
          </button>
        </form>

        <div className="divide-y divide-zinc-800/80 pt-1">
          {isLoadingStaff ? (
            <div className="py-8 flex items-center justify-center gap-2 text-xs text-zinc-500">
              <Loader2 className="w-4 h-4 animate-spin text-accent" />
              <span>Cargando equipo...</span>
            </div>
          ) : staffList.length === 0 ? (
            <div className="py-8 text-center bg-zinc-900/40 border border-dashed border-zinc-800 rounded-2xl px-4">
              <p className="text-xs font-semibold text-zinc-300">Todavía no agregaste personal al equipo</p>
              <p className="text-[11px] text-zinc-500 mt-1">
                Cargá el mail de tus cocineros o repartidores arriba para que puedan entrar con código OTP sin ver tu panel de administración.
              </p>
            </div>
          ) : (
            staffList.map((st) => {
              const assignedBranch = st.branch_id
                ? branches.find((b) => b.id === st.branch_id)?.name
                : null;

              return (
                <div
                  key={st.id}
                  className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <span className="font-mono text-zinc-200 font-semibold truncate">{st.email}</span>
                    {assignedBranch && (
                      <span className="text-[11px] text-zinc-500 flex items-center gap-1">
                        <MapPin className="w-3 h-3" />
                        {assignedBranch}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2.5 py-1 rounded-full font-bold uppercase text-[10px] ${
                        st.role === 'staff'
                          ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                          : 'bg-yellow-500/10 text-yellow-400 border border-yellow-500/20'
                      }`}
                    >
                      {st.role === 'staff' ? 'Cocina / Staff' : 'Repartidor'}
                    </span>

                    <button
                      type="button"
                      onClick={() => handleRemoveStaff(st)}
                      disabled={removingStaffId === st.id}
                      title="Revocar acceso"
                      aria-label="Revocar acceso"
                      className="p-1.5 rounded-xl bg-zinc-900 hover:bg-rose-500/20 border border-zinc-800 text-zinc-400 hover:text-rose-400 transition disabled:opacity-50"
                    >
                      {removingStaffId === st.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
