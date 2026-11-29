'use client';

import React, { useState } from 'react';
import { CreditCard, Building2, Palette, Shield, UserPlus, Check } from 'lucide-react';
import { Business, StaffMember } from '@/types/database';
import { createClient } from '@/lib/supabase/client';
import { isValidUUID } from '@/lib/utils/format';

interface PaymentStaffConfigProps {
  business: Business;
  onUpdateBusiness: (updated: Business) => void;
}

export default function PaymentStaffConfig({
  business,
  onUpdateBusiness,
}: PaymentStaffConfigProps) {
  const [mpToken, setMpToken] = useState(business.mp_access_token || '');
  const [alias, setAlias] = useState(business.transfer_alias || '');
  const [cbu, setCbu] = useState(business.transfer_cbu || '');
  const [accentColor, setAccentColor] = useState(business.accent_color || '#FACC15');
  const [isSaving, setIsSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  // Staff simulation
  const [staffEmail, setStaffEmail] = useState('');
  const [staffRole, setStaffRole] = useState<'staff' | 'driver'>('staff');
  const [staffList, setStaffList] = useState<any[]>([
    { id: '1', email: 'cocina@mankerz.xyz', role: 'staff' },
    { id: '2', email: 'cadete1@mankerz.xyz', role: 'driver' },
  ]);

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

  const handleAddStaff = (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffEmail.trim()) return;
    setStaffList([...staffList, { id: Date.now().toString(), email: staffEmail, role: staffRole }]);
    setStaffEmail('');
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

      {/* Staff & Roles Management */}
      <div className="bg-[#18181B] border border-zinc-800 rounded-3xl p-6 shadow-xl space-y-4">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Shield className="w-5 h-5 text-accent" />
            Equipo de Trabajo & Roles
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            Otorga acceso a la pantalla de cocina (KDS) o a la vista de repartidor por correo electrónico.
          </p>
        </div>

        <form onSubmit={handleAddStaff} className="flex gap-2">
          <input
            type="email"
            required
            placeholder="correo@empleado.com"
            value={staffEmail}
            onChange={(e) => setStaffEmail(e.target.value)}
            className="flex-1 bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-accent"
          />
          <select
            value={staffRole}
            onChange={(e) => setStaffRole(e.target.value as any)}
            className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-300 focus:outline-none focus:border-accent"
          >
            <option value="staff">Personal Cocina / Mostrador</option>
            <option value="driver">Repartidor (Cadete)</option>
          </select>
          <button
            type="submit"
            className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-white font-semibold text-xs rounded-xl transition flex items-center gap-1.5"
          >
            <UserPlus className="w-3.5 h-3.5" />
            Asignar Rol
          </button>
        </form>

        <div className="divide-y divide-zinc-800/80 pt-2">
          {staffList.map((st) => (
            <div key={st.id} className="py-2.5 flex items-center justify-between text-xs">
              <span className="font-mono text-zinc-300">{st.email}</span>
              <span
                className={`px-2.5 py-0.5 rounded-full font-bold uppercase text-[10px] ${
                  st.role === 'staff'
                    ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                    : 'bg-yellow-500/10 text-yellow-400 border border-yellow-500/20'
                }`}
              >
                {st.role === 'staff' ? 'Cocina / Staff' : 'Repartidor'}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
