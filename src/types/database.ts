export type BusinessStatus = 'active' | 'suspended' | 'trial' | 'paused';
export type BusinessPaymentStatus = 'paid' | 'unpaid' | 'past_due';
export type OrderType = 'delivery' | 'takeaway' | 'dine_in';
export type PaymentMethod = 'mercadopago' | 'transfer' | 'cash';
export type PaymentStatus = 'pending' | 'confirmed';
export type OrderStatus =
  | 'pending'
  | 'preparing'
  | 'waiting_delivery'
  | 'ready'
  | 'in_transit'
  | 'delivered'
  | 'cancelled';
export type DeliveryRouteStatus = 'active' | 'completed';
export type StaffRole = 'owner' | 'staff' | 'driver';

export interface ModifierOption {
  name: string;
  price: number;
}

export interface ModifierGroup {
  name: string;
  required: boolean;
  max_select: number;
  options: ModifierOption[];
}

export interface Business {
  id: string;
  name: string;
  slug: string;
  logo_url: string | null;
  accent_color: string;
  owner_id: string | null;
  status: BusinessStatus;
  subscription_ends_at: string | null;
  grace_period_ends_at: string | null;
  payment_status: BusinessPaymentStatus;
  mp_access_token: string | null;
  transfer_alias: string | null;
  transfer_cbu: string | null;
  created_at: string;
  updated_at: string;
}

export interface Branch {
  id: string;
  business_id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  phone: string | null;
  is_active: boolean;
  enable_delivery: boolean;
  enable_takeaway: boolean;
  enable_dine_in: boolean;
  created_at: string;
  updated_at: string;
}

export interface Category {
  id: string;
  business_id: string;
  name: string;
  sort_order: number;
  created_at: string;
}

export interface Product {
  id: string;
  business_id: string;
  category_id: string | null;
  name: string;
  description: string | null;
  base_price: number;
  image_url: string | null;
  modifiers: ModifierGroup[];
  created_at: string;
  updated_at: string;
}

export interface BranchProduct {
  id: string;
  branch_id: string;
  product_id: string;
  is_visible: boolean;
  is_available: boolean;
  created_at: string;
  updated_at: string;
  product?: Product;
}

export interface OrderItemModifier {
  group_name: string;
  option_name: string;
  price: number;
}

export interface OrderItem {
  product_id: string;
  name: string;
  base_price: number;
  unit_price: number;
  quantity: number;
  subtotal: number;
  selected_modifiers: OrderItemModifier[];
  notes?: string;
  image_url?: string | null;
}

export interface Order {
  id: string;
  order_number: number;
  business_id: string;
  branch_id: string;
  order_type: OrderType;
  table_number: string | null;
  customer_name: string;
  customer_phone: string;
  delivery_address: string | null;
  delivery_lat: number | null;
  delivery_lng: number | null;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  cash_amount: number | null;
  change_due: number | null;
  total_amount: number;
  status: OrderStatus;
  route_id: string | null;
  stop_order: number | null;
  delivery_notes: string | null;
  items: OrderItem[];
  created_at: string;
  updated_at: string;
  branch?: Branch;
  business?: Business;
}

export interface DeliveryRoute {
  id: string;
  branch_id: string;
  driver_id: string | null;
  status: DeliveryRouteStatus;
  ordered_order_ids: string[];
  route_geometry: any;
  current_stop_index: number;
  created_at: string;
  updated_at: string;
}

export interface StaffMember {
  id: string;
  business_id: string;
  branch_id: string | null;
  user_id: string;
  role: StaffRole;
  created_at: string;
  updated_at: string;
  user_email?: string;
}
