'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { OrderItem, OrderType, PaymentMethod } from '@/types/database';

interface CartContextType {
  items: OrderItem[];
  businessSlug: string | null;
  branchId: string | null;
  tableNumber: string | null;
  orderType: OrderType;
  paymentMethod: PaymentMethod;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  deliveryLat: number | null;
  deliveryLng: number | null;
  cashAmount: number | null;
  notes: string;
  setBusinessSlug: (slug: string) => void;
  setBranchId: (id: string | null) => void;
  setTableNumber: (table: string | null) => void;
  setOrderType: (type: OrderType) => void;
  setPaymentMethod: (method: PaymentMethod) => void;
  setCustomerName: (name: string) => void;
  setCustomerPhone: (phone: string) => void;
  setDeliveryAddress: (address: string, lat?: number | null, lng?: number | null) => void;
  setCashAmount: (amount: number | null) => void;
  setNotes: (notes: string) => void;
  addItem: (item: OrderItem) => void;
  removeItem: (index: number) => void;
  updateQuantity: (index: number, quantity: number) => void;
  clearCart: () => void;
  totalAmount: number;
  itemsCount: number;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

const STORAGE_KEY = 'mankerz_eats_cart';

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<OrderItem[]>([]);
  const [businessSlug, setBusinessSlug] = useState<string | null>(null);
  const [branchId, setBranchId] = useState<string | null>(null);
  const [tableNumber, setTableNumber] = useState<string | null>(null);
  const [orderType, setOrderType] = useState<OrderType>('delivery');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [customerName, setCustomerName] = useState<string>('');
  const [customerPhone, setCustomerPhone] = useState<string>('');
  const [deliveryAddress, setDeliveryAddressState] = useState<string>('');
  const [deliveryLat, setDeliveryLat] = useState<number | null>(null);
  const [deliveryLng, setDeliveryLng] = useState<number | null>(null);
  const [cashAmount, setCashAmount] = useState<number | null>(null);
  const [notes, setNotes] = useState<string>('');

  // Load cart from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed.items)) setItems(parsed.items);
        if (parsed.businessSlug) setBusinessSlug(parsed.businessSlug);
        if (parsed.branchId) setBranchId(parsed.branchId);
        if (parsed.tableNumber) setTableNumber(parsed.tableNumber);
        if (parsed.orderType) setOrderType(parsed.orderType);
        if (parsed.customerName) setCustomerName(parsed.customerName);
        if (parsed.customerPhone) setCustomerPhone(parsed.customerPhone);
        if (parsed.deliveryAddress) setDeliveryAddressState(parsed.deliveryAddress);
        if (parsed.deliveryLat) setDeliveryLat(parsed.deliveryLat);
        if (parsed.deliveryLng) setDeliveryLng(parsed.deliveryLng);
      }
    } catch (err) {
      console.warn('Failed to parse cart storage:', err);
    }
  }, []);

  // Save cart to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          items,
          businessSlug,
          branchId,
          tableNumber,
          orderType,
          customerName,
          customerPhone,
          deliveryAddress,
          deliveryLat,
          deliveryLng,
        })
      );
    } catch (err) {
      console.warn('Failed to save cart storage:', err);
    }
  }, [
    items,
    businessSlug,
    branchId,
    tableNumber,
    orderType,
    customerName,
    customerPhone,
    deliveryAddress,
    deliveryLat,
    deliveryLng,
  ]);

  const addItem = (newItem: OrderItem) => {
    setItems((prev) => {
      // Check if identical item (same product_id and identical modifiers) exists
      const existingIdx = prev.findIndex(
        (item) =>
          item.product_id === newItem.product_id &&
          JSON.stringify(item.selected_modifiers) === JSON.stringify(newItem.selected_modifiers)
      );

      if (existingIdx >= 0) {
        const updated = [...prev];
        const existing = updated[existingIdx];
        const newQty = existing.quantity + newItem.quantity;
        updated[existingIdx] = {
          ...existing,
          quantity: newQty,
          subtotal: newQty * existing.unit_price,
        };
        return updated;
      }
      return [...prev, newItem];
    });
  };

  const removeItem = (index: number) => {
    setItems((prev) => prev.filter((_, idx) => idx !== index));
  };

  const updateQuantity = (index: number, quantity: number) => {
    if (quantity <= 0) {
      removeItem(index);
      return;
    }
    setItems((prev) => {
      const updated = [...prev];
      if (updated[index]) {
        updated[index] = {
          ...updated[index],
          quantity,
          subtotal: quantity * updated[index].unit_price,
        };
      }
      return updated;
    });
  };

  const clearCart = () => {
    setItems([]);
    setCashAmount(null);
    setNotes('');
  };

  const setDeliveryAddress = (address: string, lat?: number | null, lng?: number | null) => {
    setDeliveryAddressState(address);
    if (lat !== undefined) setDeliveryLat(lat);
    if (lng !== undefined) setDeliveryLng(lng);
  };

  const totalAmount = items.reduce((acc, curr) => acc + curr.subtotal, 0);
  const itemsCount = items.reduce((acc, curr) => acc + curr.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        items,
        businessSlug,
        branchId,
        tableNumber,
        orderType,
        paymentMethod,
        customerName,
        customerPhone,
        deliveryAddress,
        deliveryLat,
        deliveryLng,
        cashAmount,
        notes,
        setBusinessSlug,
        setBranchId,
        setTableNumber,
        setOrderType,
        setPaymentMethod,
        setCustomerName,
        setCustomerPhone,
        setDeliveryAddress,
        setCashAmount,
        setNotes,
        addItem,
        removeItem,
        updateQuantity,
        clearCart,
        totalAmount,
        itemsCount,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
}
