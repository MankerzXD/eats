'use client';

import React, { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { QrCode, Download, Printer, ExternalLink, Info } from 'lucide-react';
import { Branch } from '@/types/database';

interface QRGeneratorProps {
  negocio: string;
  branches: Branch[];
}

export default function QRGenerator({ negocio, branches }: QRGeneratorProps) {
  const [selectedBranchId, setSelectedBranchId] = useState<string>(
    branches[0]?.id || ''
  );
  const [startTable, setStartTable] = useState<number>(1);
  const [endTable, setEndTable] = useState<number>(12);

  const baseUrl = typeof window !== 'undefined' ? window.location.origin : 'https://eats.mankerz.xyz';

  // Generate table list
  const tables = [];
  const start = Math.max(1, startTable);
  const end = Math.max(start, Math.min(start + 50, endTable));

  for (let i = start; i <= end; i++) {
    const tableUrl = `${baseUrl}/${negocio}?branch=${selectedBranchId}&mesa=${i}`;
    tables.push({ number: i, url: tableUrl });
  }

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      <div className="bg-[#18181B] border border-zinc-800 rounded-3xl p-6 shadow-xl space-y-4">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <QrCode className="w-5 h-5 text-accent" />
            Generador de Códigos QR para Mesas
          </h2>
          <p className="text-xs text-zinc-400 mt-1">
            Imprimí y pegá los códigos QR en cada mesa. Cuando los comensales los escanean, la tienda
            se abre con la mesa ya asignada y el modo salón bloqueado.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
          <div>
            <label className="text-xs font-semibold text-zinc-300 block mb-1.5">
              Sucursal
            </label>
            <select
              value={selectedBranchId}
              onChange={(e) => setSelectedBranchId(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-accent"
            >
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-semibold text-zinc-300 block mb-1.5">
              Mesa Inicial
            </label>
            <input
              type="number"
              min={1}
              value={startTable}
              onChange={(e) => setStartTable(parseInt(e.target.value) || 1)}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-accent"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-zinc-300 block mb-1.5">
              Mesa Final
            </label>
            <input
              type="number"
              min={startTable}
              max={startTable + 50}
              value={endTable}
              onChange={(e) => setEndTable(parseInt(e.target.value) || startTable)}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-accent"
            />
          </div>
        </div>

        <div className="pt-2 flex justify-end gap-3">
          <button
            onClick={handlePrint}
            className="px-4 py-2 bg-accent hover:bg-accent-hover text-black font-bold rounded-xl text-xs transition flex items-center gap-1.5 shadow-md shadow-accent/20"
          >
            <Printer className="w-3.5 h-3.5" />
            Imprimir todos los QRs
          </button>
        </div>
      </div>

      {/* Grid of Generated QRs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 print:grid-cols-2">
        {tables.map((t) => (
          <div
            key={t.number}
            className="bg-[#18181B] border border-zinc-800 rounded-2xl p-5 text-center flex flex-col items-center justify-between shadow-lg print:border-black print:text-black print:bg-white"
          >
            <div className="mb-3">
              <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-widest block">
                {negocio}
              </span>
              <h3 className="text-xl font-black text-white print:text-black">
                MESA {t.number}
              </h3>
            </div>

            <div className="p-3 bg-white rounded-xl shadow-inner mb-3">
              <QRCodeSVG
                value={t.url}
                size={130}
                level="M"
                includeMargin={false}
              />
            </div>

            <p className="text-[10px] text-zinc-400 print:text-zinc-600 mb-2 font-medium">
              Escaneá para pedir desde tu mesa
            </p>

            <a
              href={t.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[11px] text-accent hover:underline flex items-center gap-1 print:hidden"
            >
              <span>Probar URL</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        ))}
      </div>
    </div>
  );
}
