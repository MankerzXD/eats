'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  X,
  CreditCard,
  Banknote,
  Building2,
  Copy,
  Check,
  MapPin,
  Search,
  AlertCircle,
  ShoppingBag,
  Bike,
  Store,
  UtensilsCrossed,
} from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { Business, Branch, OrderType, PaymentMethod } from '@/types/database';
import { formatCurrency, generateUUID } from '@/lib/utils/format';
import { geocodeAddress, GeocodeResult } from '@/lib/utils/geo';
import { saveActiveOrder } from '@/lib/utils/activeOrders';
import dynamic from 'next/dynamic';
import { createClient } from '@/lib/supabase/client';

const LocationPickerMap = dynamic(
  () => import('@/components/map/LocationPickerMap'),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-44 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-500 animate-pulse text-xs">
        Cargando mapa...
      </div>
    ),
  }
);

interface CheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  business: Business;
  selectedBranch: Branch;
}

export default function CheckoutModal({
  isOpen,
  onClose,
  business,
  selectedBranch,
}: CheckoutModalProps) {
  const router = useRouter();
  const {
    items,
    totalAmount,
    orderType,
    setOrderType,
    tableNumber,
    customerName,
    setCustomerName,
    customerPhone,
    setCustomerPhone,
    deliveryAddress,
    setDeliveryAddress,
    deliveryLat,
    deliveryLng,
    paymentMethod,
    setPaymentMethod,
    cashAmount,
    setCashAmount,
    notes,
    setNotes,
    clearCart,
  } = useCart();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Address search and breakdown states
  const [searchQuery, setSearchQuery] = useState('');
  const [street, setStreet] = useState('');
  const [streetNumber, setStreetNumber] = useState('');
  const [apartment, setApartment] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [courierNotes, setCourierNotes] = useState('');
  const [addressSuggestions, setAddressSuggestions] = useState<GeocodeResult[]>([]);
  const [isSearchingAddress, setIsSearchingAddress] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Sync address fields from existing context state
  useEffect(() => {
    if (deliveryAddress && !street) {
      // Try to parse street and number if present
      const match = deliveryAddress.match(/^(.*?)\s+(\d+[a-zA-Z]?)(?:,\s*(.*))?$/);
      if (match) {
        setStreet(match[1].trim());
        setStreetNumber(match[2].trim());
        if (match[3]) setNeighborhood(match[3].trim());
      } else {
        setStreet(deliveryAddress);
      }
    }
  }, [deliveryAddress]);

  if (!isOpen) return null;

  // Change due calculation
  const changeDue =
    paymentMethod === 'cash' && cashAmount && cashAmount >= totalAmount
      ? cashAmount - totalAmount
      : 0;

  const isDineInLocked = Boolean(tableNumber);

  // Copy to clipboard helper
  const handleCopy = (text: string, field: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 2000);
  };

  // Helper to compose full clean address and sync with CartContext
  const updateAddress = (
    newStreet: string,
    newNumber: string,
    newApt: string,
    newNeigh: string,
    lat?: number | null,
    lng?: number | null
  ) => {
    setStreet(newStreet);
    setStreetNumber(newNumber);
    setApartment(newApt);
    setNeighborhood(newNeigh);

    const parts: string[] = [];
    if (newStreet.trim()) {
      if (newNumber.trim()) {
        parts.push(`${newStreet.trim()} ${newNumber.trim()}`);
      } else {
        parts.push(newStreet.trim());
      }
    }
    if (newApt.trim()) {
      parts.push(`Piso/Depto: ${newApt.trim()}`);
    }
    if (newNeigh.trim()) {
      parts.push(newNeigh.trim());
    }

    const fullAddr = parts.join(', ');
    const targetLat = typeof lat === 'number' ? lat : deliveryLat;
    const targetLng = typeof lng === 'number' ? lng : deliveryLng;

    setDeliveryAddress(fullAddr, targetLat, targetLng);
  };

  // Search address with debounce
  const handleAddressSearch = async (val: string) => {
    setSearchQuery(val);
    if (val.trim().length < 3) {
      setAddressSuggestions([]);
      return;
    }
    setIsSearchingAddress(true);
    try {
      const results = await geocodeAddress(val);
      setAddressSuggestions(results);
    } finally {
      setIsSearchingAddress(false);
    }
  };

  const handleSelectAddressSuggestion = (suggestion: GeocodeResult) => {
    const chosenRoad = suggestion.road || suggestion.display_name.split(',')[0].trim();
    const chosenCity = suggestion.city || '';

    // Check if user had typed a number in the search query (e.g. "Esteban Gómez 1450")
    const numberMatch = searchQuery.match(/\b\d+\b/);
    const foundNumber = numberMatch ? numberMatch[0] : (streetNumber || suggestion.house_number || '');

    updateAddress(chosenRoad, foundNumber, apartment, chosenCity, suggestion.lat, suggestion.lng);
    setSearchQuery(`${chosenRoad}${foundNumber ? ` ${foundNumber}` : ''}${chosenCity ? `, ${chosenCity}` : ''}`);
    setAddressSuggestions([]);
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    // Validations
    if (!customerName.trim()) {
      setErrorMessage('Por favor ingresa tu nombre');
      return;
    }
    if (!customerPhone.trim()) {
      setErrorMessage('Por favor ingresa un teléfono o WhatsApp de contacto');
      return;
    }
    if (orderType === 'delivery') {
      if (!street.trim()) {
        setErrorMessage('Por favor ingresa el nombre de la calle de entrega');
        return;
      }
      if (!streetNumber.trim()) {
        setErrorMessage('Por favor ingresa la numeración / altura de tu casa (ej: 1450 o S/N)');
        return;
      }
      if (!deliveryLat || !deliveryLng) {
        setErrorMessage('Por favor confirma o ajusta la ubicación de tu casa en el mapa');
        return;
      }
    }
    if (paymentMethod === 'cash') {
      if (!cashAmount || cashAmount < totalAmount) {
        setErrorMessage(`El monto en efectivo debe ser igual o mayor al total (${formatCurrency(totalAmount)})`);
        return;
      }
    }

    setIsSubmitting(true);

    try {
      const supabase = createClient();
      const orderPayload = {
        business_id: business.id,
        branch_id: selectedBranch.id,
        order_type: orderType,
        table_number: orderType === 'dine_in' ? tableNumber || null : null,
        customer_name: customerName.trim(),
        customer_phone: customerPhone.trim(),
        delivery_address: orderType === 'delivery' ? deliveryAddress.trim() : null,
        delivery_lat: orderType === 'delivery' ? deliveryLat : null,
        delivery_lng: orderType === 'delivery' ? deliveryLng : null,
        delivery_notes: orderType === 'delivery' ? (courierNotes.trim() || null) : null,
        payment_method: paymentMethod,
        payment_status: paymentMethod === 'cash' ? 'pending' : 'confirmed',
        cash_amount: paymentMethod === 'cash' ? cashAmount : null,
        change_due: paymentMethod === 'cash' ? changeDue : 0,
        total_amount: totalAmount,
        status: 'pending',
        items: items,
      };

      // Try Supabase insert
      let createdOrderId: string | null = null;
      let createdOrderNumber: number = Math.floor(1000 + Math.random() * 9000);
      try {
        const { data, error } = await supabase
          .from('orders')
          .insert(orderPayload)
          .select('id, order_number')
          .single();

        if (error) {
          console.warn('Supabase insert warning, using mock order fallback:', error.message);
        } else if (data?.id) {
          createdOrderId = data.id;
          if (typeof data.order_number === 'number') {
            createdOrderNumber = data.order_number;
          }
        }
      } catch (sbErr) {
        console.warn('Supabase client connection notice:', sbErr);
      }

      const nowIso = new Date().toISOString();

      // If Supabase not connected or mock mode, generate fallback ID
      if (!createdOrderId) {
        createdOrderId = generateUUID();
        // Store in localStorage for client demo persistence
        try {
          const storedOrders = JSON.parse(localStorage.getItem('mankerz_demo_orders') || '[]');
          storedOrders.unshift({
            ...orderPayload,
            id: createdOrderId,
            order_number: createdOrderNumber,
            created_at: nowIso,
            updated_at: nowIso,
          });
          localStorage.setItem('mankerz_demo_orders', JSON.stringify(storedOrders));
        } catch (storageErr) {
          console.warn('Demo storage warning:', storageErr);
        }
      }

      // Persist active order for the minimalist storefront tracker (delivery, takeaway, dine-in)
      saveActiveOrder(business.slug, {
        id: createdOrderId,
        order_number: createdOrderNumber,
        order_type: orderType,
        table_number: orderType === 'dine_in' ? tableNumber || null : null,
        status: 'pending',
        total_amount: totalAmount,
        created_at: nowIso,
        updated_at: nowIso,
      });

      clearCart();
      onClose();
      router.push(`/${business.slug}/order/${createdOrderId}`);
    } catch (err: any) {
      console.error('Submit order error:', err);
      setErrorMessage(err.message || 'Error al procesar el pedido. Intente nuevamente.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-[#18181B] border border-zinc-800 w-full max-w-xl rounded-t-3xl sm:rounded-3xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Modal Header */}
        <div className="p-5 border-b border-zinc-800 flex items-center justify-between flex-shrink-0 bg-zinc-900/60">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-accent" />
            <h2 className="text-lg font-bold text-white">Finalizar Pedido</h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Cerrar modal de pago"
            className="w-8 h-8 rounded-full bg-zinc-800 flex items-center justify-center text-zinc-400 hover:text-white transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <form onSubmit={handleSubmitOrder} className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
          {errorMessage && (
            <div className="p-3.5 bg-red-950/60 border border-red-500/40 rounded-2xl flex items-center gap-3 text-red-300 text-xs">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* 1. Modalidad de entrega */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-zinc-300 uppercase tracking-wider">
              1. Modalidad de Pedido
            </label>

            {isDineInLocked ? (
              <div className="p-3 bg-blue-950/40 border border-blue-500/30 rounded-2xl flex items-center justify-between">
                <div>
                  <span className="text-xs text-blue-400 font-bold block">Consumo en el Local</span>
                  <span className="text-sm font-semibold text-white">Mesa asignada: #{tableNumber}</span>
                </div>
                <span className="text-xs px-2.5 py-1 bg-blue-500/20 text-blue-300 rounded-full font-medium">
                  Bloqueada por QR
                </span>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                {selectedBranch.enable_delivery && (
                  <button
                    type="button"
                    onClick={() => setOrderType('delivery')}
                    className={`py-2.5 px-3 rounded-2xl text-xs font-semibold border transition flex items-center justify-center gap-1.5 ${orderType === 'delivery'
                      ? 'bg-accent text-black border-accent shadow-md shadow-accent/20'
                      : 'bg-zinc-900 text-zinc-300 border-zinc-800 hover:border-zinc-700'
                      }`}
                  >
                    <Bike className="w-3.5 h-3.5" />
                    <span>Delivery</span>
                  </button>
                )}
                {selectedBranch.enable_takeaway && (
                  <button
                    type="button"
                    onClick={() => setOrderType('takeaway')}
                    className={`py-2.5 px-3 rounded-2xl text-xs font-semibold border transition flex items-center justify-center gap-1.5 ${orderType === 'takeaway'
                      ? 'bg-accent text-black border-accent shadow-md shadow-accent/20'
                      : 'bg-zinc-900 text-zinc-300 border-zinc-800 hover:border-zinc-700'
                      }`}
                  >
                    <Store className="w-3.5 h-3.5" />
                    <span>Retiro</span>
                  </button>
                )}
                {selectedBranch.enable_dine_in && (
                  <button
                    type="button"
                    onClick={() => setOrderType('dine_in')}
                    className={`py-2.5 px-3 rounded-2xl text-xs font-semibold border transition flex items-center justify-center gap-1.5 ${orderType === 'dine_in'
                      ? 'bg-accent text-black border-accent shadow-md shadow-accent/20'
                      : 'bg-zinc-900 text-zinc-300 border-zinc-800 hover:border-zinc-700'
                      }`}
                  >
                    <UtensilsCrossed className="w-3.5 h-3.5" />
                    <span>Salón</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* 2. Datos del cliente */}
          <div className="space-y-3">
            <label className="text-xs font-semibold text-zinc-300 uppercase tracking-wider">
              2. Tus Datos de Contacto
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <input
                  type="text"
                  required
                  placeholder="Tu Nombre completo"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-accent transition"
                />
              </div>
              <div>
                <input
                  type="tel"
                  required
                  placeholder="WhatsApp / Teléfono"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-accent transition"
                />
              </div>
            </div>
          </div>

          {/* 3. Dirección (si es delivery) */}
          {orderType === 'delivery' && (
            <div className="space-y-3.5 pt-1 bg-zinc-900/40 p-4 rounded-2xl border border-zinc-800">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-accent" />
                  <span>3. Dirección de Entrega</span>
                </label>
                <span className="text-[11px] text-zinc-400">Entrega a domicilio</span>
              </div>

              {/* Buscador de calle / zona */}
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-zinc-400 block">
                  Buscá tu calle o zona (autocompletado):
                </label>
                <div className="relative">
                  <div className="relative flex items-center">
                    <input
                      type="text"
                      placeholder="Escribe tu calle o zona (ej: Esteban Gómez, Grand Bourg)"
                      value={searchQuery}
                      onChange={(e) => handleAddressSearch(e.target.value)}
                      className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-9 pr-4 py-2.5 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-accent transition"
                    />
                    <Search className="w-4 h-4 text-zinc-500 absolute left-3 pointer-events-none" />
                    {isSearchingAddress && (
                      <div className="w-3.5 h-3.5 border-2 border-accent border-t-transparent rounded-full animate-spin absolute right-3 pointer-events-none" />
                    )}
                  </div>

                  {/* Suggestions dropdown */}
                  {addressSuggestions.length > 0 && (
                    <div className="absolute top-full left-0 right-0 mt-1 bg-zinc-900 border border-zinc-700 rounded-xl shadow-2xl z-30 overflow-hidden divide-y divide-zinc-800 max-h-52 overflow-y-auto">
                      {addressSuggestions.map((sug, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => handleSelectAddressSuggestion(sug)}
                          className="w-full text-left p-2.5 text-xs text-zinc-200 hover:bg-zinc-800 flex items-center gap-2 transition"
                        >
                          <MapPin className="w-3.5 h-3.5 text-accent flex-shrink-0" />
                          <span className="truncate">{sug.display_name}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Campos dedicados para Calle y Número/Altura */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="text-xs font-semibold text-zinc-200 block mb-1">
                    Calle <span className="text-accent">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Nombre de la calle (ej: Esteban Gómez)"
                    value={street}
                    onChange={(e) => updateAddress(e.target.value, streetNumber, apartment, neighborhood)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-accent"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-zinc-200 block mb-1">
                    Número / Altura <span className="text-accent">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ej: 1450 o S/N"
                    value={streetNumber}
                    onChange={(e) => updateAddress(street, e.target.value, apartment, neighborhood)}
                    className="w-full bg-zinc-900 border border-accent/40 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono focus:outline-none focus:border-accent shadow-sm"
                  />
                </div>
              </div>

              {/* Piso/Depto e Indicaciones para el repartidor */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-zinc-400 block mb-1">
                    Piso / Depto / Timbre <span className="text-zinc-600 font-normal">(Opcional)</span>
                  </label>
                  <input
                    type="text"
                    placeholder="Ej: Piso 2 Depto B, Timbre 4"
                    value={apartment}
                    onChange={(e) => updateAddress(street, streetNumber, e.target.value, neighborhood)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-accent"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-zinc-400 block mb-1">
                    Indicaciones para el delivery <span className="text-zinc-600 font-normal">(Opcional)</span>
                  </label>
                  <input
                    type="text"
                    placeholder="Ej: Portón negro, entre calles X e Y"
                    value={courierNotes}
                    onChange={(e) => setCourierNotes(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-accent"
                  />
                </div>
              </div>

              {/* Vista previa de confirmación de dirección */}
              {(street || streetNumber) && (
                <div className="p-3 bg-zinc-950/80 border border-emerald-500/30 rounded-xl text-xs flex items-start gap-2 text-emerald-400">
                  <Check className="w-4 h-4 flex-shrink-0 mt-0.5 text-emerald-400" />
                  <div className="flex-1 min-w-0">
                    <span className="font-bold text-white block">Dirección confirmada para el delivery:</span>
                    <span className="text-zinc-300 break-words">
                      {street || 'Calle'} {streetNumber || '[Falta número de casa]'}
                      {apartment ? `, Piso/Depto: ${apartment}` : ''}
                      {neighborhood ? `, ${neighborhood}` : ''}
                    </span>
                    {courierNotes && (
                      <p className="text-[11px] text-zinc-400 mt-0.5 italic">
                        Indicaciones: &quot;{courierNotes}&quot;
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Leaflet Pin Picker */}
              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between text-[11px] text-zinc-400">
                  <span>Fijá el punto de entrega en el mapa:</span>
                  <span className="text-accent font-medium">Podés arrastrar el pin</span>
                </div>
                <LocationPickerMap
                  lat={deliveryLat || selectedBranch.lat}
                  lng={deliveryLng || selectedBranch.lng}
                  onLocationChange={(newLat, newLng) => {
                    updateAddress(
                      street || 'Ubicación en mapa',
                      streetNumber,
                      apartment,
                      neighborhood,
                      newLat,
                      newLng
                    );
                  }}
                  heightClass="h-44"
                />
              </div>
            </div>
          )}

          {/* 4. Método de pago */}
          <div className="space-y-3 pt-1">
            <label className="text-xs font-semibold text-zinc-300 uppercase tracking-wider">
              {orderType === 'delivery' ? '4. Método de Pago' : '3. Método de Pago'}
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setPaymentMethod('cash')}
                className={`p-3 rounded-2xl flex flex-col items-center gap-1.5 border text-center transition ${paymentMethod === 'cash'
                  ? 'bg-accent/10 border-accent text-accent font-semibold'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:border-zinc-700'
                  }`}
              >
                <Banknote className="w-5 h-5" />
                <span className="text-xs">Efectivo</span>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('transfer')}
                className={`p-3 rounded-2xl flex flex-col items-center gap-1.5 border text-center transition ${paymentMethod === 'transfer'
                  ? 'bg-accent/10 border-accent text-accent font-semibold'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:border-zinc-700'
                  }`}
              >
                <Building2 className="w-5 h-5" />
                <span className="text-xs">Transferencia</span>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('mercadopago')}
                className={`p-3 rounded-2xl flex flex-col items-center gap-1.5 border text-center transition ${paymentMethod === 'mercadopago'
                  ? 'bg-accent/10 border-accent text-accent font-semibold'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:border-zinc-700'
                  }`}
              >
                <CreditCard className="w-5 h-5" />
                <span className="text-xs">Mercado Pago</span>
              </button>
            </div>

            {/* Transfer Details */}
            {paymentMethod === 'transfer' && (
              <div className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-4 space-y-2.5 text-xs text-zinc-300">
                <p className="font-semibold text-zinc-200">
                  Realiza la transferencia por{' '}
                  <span className="text-accent">{formatCurrency(totalAmount)}</span>:
                </p>
                {business.transfer_alias && (
                  <div className="flex items-center justify-between bg-zinc-800/80 p-2.5 rounded-xl border border-zinc-700/50">
                    <div>
                      <span className="text-[10px] text-zinc-400 block">Alias de Mercado Pago / Banco:</span>
                      <span className="font-mono font-bold text-white text-sm">
                        {business.transfer_alias}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy(business.transfer_alias!, 'alias')}
                      className="px-2.5 py-1.5 bg-zinc-700 hover:bg-zinc-600 rounded-lg text-xs flex items-center gap-1 text-white transition"
                    >
                      {copiedField === 'alias' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedField === 'alias' ? 'Copiado' : 'Copiar'}</span>
                    </button>
                  </div>
                )}
                {business.transfer_cbu && (
                  <div className="flex items-center justify-between bg-zinc-800/80 p-2.5 rounded-xl border border-zinc-700/50">
                    <div>
                      <span className="text-[10px] text-zinc-400 block">CBU / CVU:</span>
                      <span className="font-mono text-xs text-zinc-200 break-all">
                        {business.transfer_cbu}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy(business.transfer_cbu!, 'cbu')}
                      className="px-2.5 py-1.5 bg-zinc-700 hover:bg-zinc-600 rounded-lg text-xs flex items-center gap-1 text-white transition"
                    >
                      {copiedField === 'cbu' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedField === 'cbu' ? 'Copiado' : 'Copiar'}</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Cash Details with Change Due Calculation */}
            {paymentMethod === 'cash' && (
              <div className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-4 space-y-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-zinc-200 flex items-center justify-between">
                    <span>¿Con cuánto abonás? (Obligatorio)</span>
                    <span className="text-zinc-400 text-[11px]">
                      Total: {formatCurrency(totalAmount)}
                    </span>
                  </label>
                  <input
                    type="number"
                    required
                    min={totalAmount}
                    step={100}
                    placeholder={`Mínimo ${totalAmount}`}
                    value={cashAmount || ''}
                    onChange={(e) => setCashAmount(Number(e.target.value) || null)}
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-accent transition font-mono"
                  />
                </div>

                {cashAmount && cashAmount >= totalAmount && (
                  <div className="p-3 bg-emerald-950/40 border border-emerald-500/30 rounded-xl flex items-center justify-between text-xs">
                    <span className="text-emerald-400 font-medium">Vuelto a entregar:</span>
                    <span className="text-emerald-300 font-bold font-mono text-sm">
                      {formatCurrency(changeDue)}
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Mercado Pago note */}
            {paymentMethod === 'mercadopago' && (
              <div className="bg-sky-950/40 border border-sky-500/30 rounded-2xl p-3.5 text-xs text-sky-300 flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-sky-400 flex-shrink-0" />
                <span>
                  Se confirmará el pedido y serás redirigido al comprobante y tracking con simulación de pago lista para producción.
                </span>
              </div>
            )}
          </div>

          {/* Additional Notes */}
          <div className="space-y-1.5 pt-1">
            <label className="text-xs font-medium text-zinc-400">
              Instrucciones adicionales para la entrega:
            </label>
            <input
              type="text"
              placeholder="Ej: Timbre no funciona, dejar en conserjería..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2 text-xs text-zinc-200 placeholder-zinc-600 focus:outline-none focus:border-accent transition"
            />
          </div>

          {/* Submit Button */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-4 px-6 bg-accent hover:bg-accent-hover text-black font-extrabold text-base rounded-2xl transition duration-200 shadow-xl shadow-accent/20 flex items-center justify-between disabled:opacity-50"
            >
              <span>{isSubmitting ? 'Procesando pedido...' : 'Confirmar Pedido'}</span>
              <span>{formatCurrency(totalAmount)}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
