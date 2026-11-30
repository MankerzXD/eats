import { Business, Branch, Category, Product, BranchProduct, Order } from '@/types/database';
import { generateUUID } from '@/lib/utils/format';

export const MOCK_BUSINESS: Business = {
  id: 'b1111111-1111-1111-1111-111111111111',
  name: 'Mankerz Burger & Co.',
  slug: 'mankerz-burger',
  logo_url: 'https://images.unsplash.com/photo-1550547660-d9450f859349?w=300&auto=format&fit=crop&q=80',
  accent_color: '#FACC15',
  owner_id: 'user-owner-123',
  status: 'active',
  subscription_ends_at: new Date(Date.now() + 14 * 86400000).toISOString(),
  grace_period_ends_at: new Date(Date.now() + 19 * 86400000).toISOString(),
  payment_status: 'paid',
  mp_access_token: 'TEST-ACCESS-TOKEN-123',
  transfer_alias: 'mankerz.burger.mp',
  transfer_cbu: '0000003100010001000101',
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};

export const MOCK_BRANCHES: Branch[] = [
  {
    id: 'b2222222-1111-4111-8111-111111111111',
    business_id: MOCK_BUSINESS.id,
    name: 'Sucursal Palermo Hollywood',
    address: 'Humboldt 1980, Palermo, CABA',
    lat: -34.5842,
    lng: -58.4328,
    phone: '+54 11 5555-1234',
    is_active: true,
    enable_delivery: true,
    enable_takeaway: true,
    enable_dine_in: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'b2222222-2222-4222-8222-222222222222',
    business_id: MOCK_BUSINESS.id,
    name: 'Sucursal Belgrano R',
    address: 'Av. Cramer 1850, Belgrano, CABA',
    lat: -34.5680,
    lng: -58.4610,
    phone: '+54 11 5555-5678',
    is_active: true,
    enable_delivery: true,
    enable_takeaway: true,
    enable_dine_in: false,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
];

export const MOCK_CATEGORIES: Category[] = [
  {
    id: 'c1111111-1111-4111-8111-111111111111',
    business_id: MOCK_BUSINESS.id,
    name: 'Smash Burgers',
    sort_order: 1,
    created_at: new Date().toISOString(),
  },
  {
    id: 'c1111111-2222-4111-8111-111111111111',
    business_id: MOCK_BUSINESS.id,
    name: 'Acompañamientos',
    sort_order: 2,
    created_at: new Date().toISOString(),
  },
  {
    id: 'c1111111-3333-4111-8111-111111111111',
    business_id: MOCK_BUSINESS.id,
    name: 'Bebidas y Cervezas',
    sort_order: 3,
    created_at: new Date().toISOString(),
  },
];

export const MOCK_PRODUCTS: Product[] = [
  {
    id: 'd1111111-1111-4111-8111-111111111111',
    business_id: MOCK_BUSINESS.id,
    category_id: 'c1111111-1111-4111-8111-111111111111',
    name: 'Smash Bacon Deluxe',
    description: 'Medallones smash con costra caramelizada, queso cheddar artesanal x4, panceta crocante y alioli de ajo asado en pan brioche de papa.',
    base_price: 8900,
    image_url: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=800&auto=format&fit=crop&q=80',
    modifiers: [
      {
        name: 'Cantidad de Medallones',
        required: true,
        max_select: 1,
        options: [
          { name: 'Simple (1 Medallón 100g)', price: 0 },
          { name: 'Doble (2 Medallones)', price: 2000 },
          { name: 'Triple (3 Medallones)', price: 3800 },
          { name: 'Cuádruple (4 Medallones)', price: 5500 },
          { name: 'Quíntuple (5 Medallones)', price: 7000 },
          { name: 'Séxtuple (6 Medallones)', price: 8500 },
        ],
      },
      {
        name: 'Elige tu Combo',
        required: true,
        max_select: 1,
        options: [
          { name: 'Solo Hamburguesa', price: 0 },
          { name: 'Con Papas Fritas Rusticas', price: 2200 },
          { name: 'Combo Completo (Papas + Gaseosa)', price: 3400 },
        ],
      },
      {
        name: 'Toppings Extra',
        required: false,
        max_select: 3,
        options: [
          { name: 'Extra Cheddar Fundido', price: 950 },
          { name: 'Doble Panceta Ahumada', price: 1400 },
          { name: 'Cebolla Crispy', price: 750 },
          { name: 'Huevo a la Plancha', price: 800 },
        ],
      },
    ],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'd1111111-2222-4111-8111-111111111111',
    business_id: MOCK_BUSINESS.id,
    category_id: 'c1111111-1111-4111-8111-111111111111',
    name: 'Oklahoma Fried Onion Burger',
    description: 'Medallones smash aplastados directamente con finas láminas de cebolla dulce, triple cheddar inglés y salsa secreta Mankerz.',
    base_price: 8400,
    image_url: 'https://images.unsplash.com/photo-1550547660-d9450f859349?w=800&auto=format&fit=crop&q=80',
    modifiers: [
      {
        name: 'Cantidad de Medallones',
        required: true,
        max_select: 1,
        options: [
          { name: 'Simple (1 Medallón 100g)', price: 0 },
          { name: 'Doble (2 Medallones)', price: 2000 },
          { name: 'Triple (3 Medallones)', price: 3800 },
          { name: 'Cuádruple (4 Medallones)', price: 5500 },
          { name: 'Quíntuple (5 Medallones)', price: 7000 },
          { name: 'Séxtuple (6 Medallones)', price: 8500 },
        ],
      },
      {
        name: 'Elige tu Combo',
        required: true,
        max_select: 1,
        options: [
          { name: 'Solo Hamburguesa', price: 0 },
          { name: 'Con Papas Fritas', price: 2200 },
          { name: 'Combo Completo', price: 3400 },
        ],
      },
      {
        name: 'Picor',
        required: false,
        max_select: 1,
        options: [
          { name: 'Suave', price: 0 },
          { name: 'Jalapeños Extra', price: 800 },
        ],
      },
    ],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'd1111111-3333-4111-8111-111111111111',
    business_id: MOCK_BUSINESS.id,
    category_id: 'c1111111-1111-4111-8111-111111111111',
    name: 'Truffle & Crispy Mushrooms',
    description: 'Carne jugosa smash, queso gouda fundido, hongos salteados a la manteca, cebolla caramelizada y emulsión de trufa negra.',
    base_price: 9800,
    image_url: 'https://images.unsplash.com/photo-1586190848861-99aa4a171e90?w=800&auto=format&fit=crop&q=80',
    modifiers: [
      {
        name: 'Cantidad de Medallones',
        required: true,
        max_select: 1,
        options: [
          { name: 'Simple (1 Medallón 100g)', price: 0 },
          { name: 'Doble (2 Medallones)', price: 2000 },
          { name: 'Triple (3 Medallones)', price: 3800 },
          { name: 'Cuádruple (4 Medallones)', price: 5500 },
          { name: 'Quíntuple (5 Medallones)', price: 7000 },
          { name: 'Séxtuple (6 Medallones)', price: 8500 },
        ],
      },
      {
        name: 'Elige tu Combo',
        required: true,
        max_select: 1,
        options: [
          { name: 'Solo Hamburguesa', price: 0 },
          { name: 'Con Papas Trufadas con Parmesano', price: 2900 },
          { name: 'Combo Completo', price: 3900 },
        ],
      },
    ],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'd1111111-4444-4111-8111-111111111111',
    business_id: MOCK_BUSINESS.id,
    category_id: 'c1111111-2222-4111-8111-111111111111',
    name: 'Papas Cheddar & Panceta',
    description: 'Papas bastón crocantes bañadas en queso cheddar líquido artesanal, lluvia de panceta crocante y ciboulette fresco.',
    base_price: 5200,
    image_url: 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=800&auto=format&fit=crop&q=80',
    modifiers: [],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'd1111111-5555-4111-8111-111111111111',
    business_id: MOCK_BUSINESS.id,
    category_id: 'c1111111-2222-4111-8111-111111111111',
    name: 'Bastones de Mozzarella Crispy',
    description: '6 bastones empanados en panko con especias, acompañados de dip de salsa marinara casera.',
    base_price: 4900,
    image_url: 'https://images.unsplash.com/photo-1531749668029-2db88e4276c7?w=800&auto=format&fit=crop&q=80',
    modifiers: [],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'd1111111-6666-4111-8111-111111111111',
    business_id: MOCK_BUSINESS.id,
    category_id: 'c1111111-3333-4111-8111-111111111111',
    name: 'Coca-Cola Original 500ml',
    description: 'Lata o botella servida con vaso y hielo.',
    base_price: 2100,
    image_url: 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=800&auto=format&fit=crop&q=80',
    modifiers: [],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'd1111111-7777-4111-8111-111111111111',
    business_id: MOCK_BUSINESS.id,
    category_id: 'c1111111-3333-4111-8111-111111111111',
    name: 'Cerveza IPA Artesanal Patagonia 473ml',
    description: 'Lata bien fría, notas cítricas y amargor equilibrado.',
    base_price: 3600,
    image_url: 'https://images.unsplash.com/photo-1608270119864-1596fdfd5d4d?w=800&auto=format&fit=crop&q=80',
    modifiers: [],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
];

export const MOCK_BRANCH_PRODUCTS: BranchProduct[] = MOCK_PRODUCTS.map((prod) => ({
  id: prod.id.replace(/^d/, 'f'),
  branch_id: MOCK_BRANCHES[0].id,
  product_id: prod.id,
  is_visible: true,
  is_available: true,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
  product: prod,
}));

export const MOCK_ORDERS: Order[] = [
  {
    id: 'e1111111-1111-4111-8111-111111111111',
    order_number: 1041,
    business_id: MOCK_BUSINESS.id,
    branch_id: MOCK_BRANCHES[0].id,
    order_type: 'delivery',
    table_number: null,
    customer_name: 'Lucas Benítez',
    customer_phone: '+54 9 11 4444-1111',
    delivery_address: 'Av. Scalabrini Ortiz 2450, CABA',
    delivery_lat: -34.5862,
    delivery_lng: -58.4195,
    payment_method: 'cash',
    payment_status: 'pending',
    cash_amount: 15000,
    change_due: 2700,
    total_amount: 12300,
    status: 'waiting_delivery',
    route_id: null,
    stop_order: null,
    delivery_notes: null,
    items: [
      {
        product_id: 'd1111111-1111-4111-8111-111111111111',
        name: 'Smash Bacon Deluxe',
        base_price: 8900,
        unit_price: 12300,
        quantity: 1,
        subtotal: 12300,
        selected_modifiers: [
          { group_name: 'Elige tu Combo', option_name: 'Combo Completo', price: 3400 },
        ],
      },
    ],
    created_at: new Date(Date.now() - 25 * 60000).toISOString(),
    updated_at: new Date(Date.now() - 5 * 60000).toISOString(),
  },
  {
    id: 'e1111111-2222-4111-8111-111111111111',
    order_number: 1042,
    business_id: MOCK_BUSINESS.id,
    branch_id: MOCK_BRANCHES[0].id,
    order_type: 'delivery',
    table_number: null,
    customer_name: 'Martina Rossi',
    customer_phone: '+54 9 11 4444-2222',
    delivery_address: 'Gorriti 4800, Palermo Soho, CABA',
    delivery_lat: -34.5905,
    delivery_lng: -58.4285,
    payment_method: 'mercadopago',
    payment_status: 'confirmed',
    cash_amount: null,
    change_due: null,
    total_amount: 14700,
    status: 'waiting_delivery',
    route_id: null,
    stop_order: null,
    delivery_notes: null,
    items: [
      {
        product_id: 'd1111111-2222-4111-8111-111111111111',
        name: 'Oklahoma Fried Onion Burger',
        base_price: 8400,
        unit_price: 9500,
        quantity: 1,
        subtotal: 9500,
        selected_modifiers: [
          { group_name: 'Toppings Extra', option_name: 'Extra Cheddar', price: 1100 },
        ],
      },
      {
        product_id: 'd1111111-4444-4111-8111-111111111111',
        name: 'Papas Cheddar & Panceta',
        base_price: 5200,
        unit_price: 5200,
        quantity: 1,
        subtotal: 5200,
        selected_modifiers: [],
      },
    ],
    created_at: new Date(Date.now() - 15 * 60000).toISOString(),
    updated_at: new Date(Date.now() - 3 * 60000).toISOString(),
  },
  {
    id: 'e1111111-3333-4111-8111-111111111111',
    order_number: 1043,
    business_id: MOCK_BUSINESS.id,
    branch_id: MOCK_BRANCHES[0].id,
    order_type: 'dine_in',
    table_number: '12',
    customer_name: 'Santiago G.',
    customer_phone: '+54 9 11 4444-3333',
    delivery_address: null,
    delivery_lat: null,
    delivery_lng: null,
    payment_method: 'transfer',
    payment_status: 'confirmed',
    cash_amount: null,
    change_due: null,
    total_amount: 13400,
    status: 'preparing',
    route_id: null,
    stop_order: null,
    delivery_notes: null,
    items: [
      {
        product_id: 'd1111111-3333-4111-8111-111111111111',
        name: 'Truffle & Crispy Mushrooms',
        base_price: 9800,
        unit_price: 9800,
        quantity: 1,
        subtotal: 9800,
        selected_modifiers: [],
      },
      {
        product_id: 'd1111111-7777-4111-8111-111111111111',
        name: 'Cerveza IPA Artesanal Patagonia',
        base_price: 3600,
        unit_price: 3600,
        quantity: 1,
        subtotal: 3600,
        selected_modifiers: [],
      },
    ],
    created_at: new Date(Date.now() - 10 * 60000).toISOString(),
    updated_at: new Date(Date.now() - 8 * 60000).toISOString(),
  },
  {
    id: 'e1111111-4444-4111-8111-111111111111',
    order_number: 1044,
    business_id: MOCK_BUSINESS.id,
    branch_id: MOCK_BRANCHES[0].id,
    order_type: 'takeaway',
    table_number: null,
    customer_name: 'Camila Díaz',
    customer_phone: '+54 9 11 4444-4444',
    delivery_address: null,
    delivery_lat: null,
    delivery_lng: null,
    payment_method: 'cash',
    payment_status: 'pending',
    cash_amount: 10000,
    change_due: 1100,
    total_amount: 8900,
    status: 'pending',
    route_id: null,
    stop_order: null,
    delivery_notes: null,
    items: [
      {
        product_id: 'd1111111-1111-4111-8111-111111111111',
        name: 'Smash Bacon Deluxe',
        base_price: 8900,
        unit_price: 8900,
        quantity: 1,
        subtotal: 8900,
        selected_modifiers: [],
      },
    ],
    created_at: new Date(Date.now() - 4 * 60000).toISOString(),
    updated_at: new Date(Date.now() - 4 * 60000).toISOString(),
  },
];

// ==========================================
// MOCK DATA: CAFETERÍA DE ESPECIALIDAD (mankerz-cafe)
// ==========================================

export const MOCK_CAFE_BUSINESS: Business = {
  id: 'b2222222-2222-2222-2222-222222222222',
  name: 'Mankerz Specialty Coffee',
  slug: 'mankerz-cafe',
  logo_url: 'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?w=300&auto=format&fit=crop&q=80',
  accent_color: '#D97706',
  owner_id: 'user-cafe-owner',
  status: 'active',
  subscription_ends_at: new Date(Date.now() + 20 * 86400000).toISOString(),
  grace_period_ends_at: new Date(Date.now() + 25 * 86400000).toISOString(),
  payment_status: 'paid',
  mp_access_token: 'TEST-CAFE-TOKEN-456',
  transfer_alias: 'mankerz.cafe.mp',
  transfer_cbu: '0000003100020002000202',
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};

export const MOCK_CAFE_BRANCHES: Branch[] = [
  {
    id: 'b2222222-3333-4333-8333-333333333333',
    business_id: MOCK_CAFE_BUSINESS.id,
    name: 'Sucursal Palermo Roastery',
    address: 'Gorriti 4850, Palermo Soho, CABA',
    lat: -34.5880,
    lng: -58.4285,
    phone: '+54 11 5555-8881',
    is_active: true,
    enable_delivery: true,
    enable_takeaway: true,
    enable_dine_in: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'b2222222-4444-4444-8444-444444444444',
    business_id: MOCK_CAFE_BUSINESS.id,
    name: 'Sucursal Recoleta Boutique',
    address: 'Av. Quintana 420, Recoleta, CABA',
    lat: -34.5889,
    lng: -58.3880,
    phone: '+54 11 5555-8882',
    is_active: true,
    enable_delivery: false,
    enable_takeaway: true,
    enable_dine_in: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
];

export const MOCK_CAFE_CATEGORIES: Category[] = [
  {
    id: 'c1111111-4444-4111-8111-111111111111',
    business_id: MOCK_CAFE_BUSINESS.id,
    name: 'Café de Especialidad',
    sort_order: 1,
    created_at: new Date().toISOString(),
  },
  {
    id: 'c1111111-5555-4111-8111-111111111111',
    business_id: MOCK_CAFE_BUSINESS.id,
    name: 'Tostadas y Brunch',
    sort_order: 2,
    created_at: new Date().toISOString(),
  },
  {
    id: 'c1111111-6666-4111-8111-111111111111',
    business_id: MOCK_CAFE_BUSINESS.id,
    name: 'Pastelería y Bakery',
    sort_order: 3,
    created_at: new Date().toISOString(),
  },
  {
    id: 'c1111111-7777-4111-8111-111111111111',
    business_id: MOCK_CAFE_BUSINESS.id,
    name: 'Bebidas Frías y Cold Brew',
    sort_order: 4,
    created_at: new Date().toISOString(),
  },
];

export const MOCK_CAFE_PRODUCTS: Product[] = [
  {
    id: 'd2222222-1111-4111-8111-111111111111',
    business_id: MOCK_CAFE_BUSINESS.id,
    category_id: 'c1111111-4444-4111-8111-111111111111',
    name: 'Flat White Doble Shot',
    description: 'Doble espresso de origen Colombia Huila con leche emulsionada sedosa y microespuma aterciopelada.',
    base_price: 4800,
    image_url: 'https://images.unsplash.com/photo-1577968897966-3d4325b36b61?w=800&auto=format&fit=crop&q=80',
    modifiers: [
      {
        name: 'Tipo de Leche',
        required: true,
        max_select: 1,
        options: [
          { name: 'Leche Entera de Campo', price: 0 },
          { name: 'Leche Descremada', price: 0 },
          { name: 'Leche de Almendras', price: 700 },
          { name: 'Leche de Avena Barista', price: 800 },
        ],
      },
      {
        name: 'Intensidad',
        required: false,
        max_select: 1,
        options: [
          { name: 'Extra Shot Espresso', price: 900 },
          { name: 'Descafeinado', price: 0 },
        ],
      },
    ],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'd2222222-2222-4111-8111-111111111111',
    business_id: MOCK_CAFE_BUSINESS.id,
    category_id: 'c1111111-4444-4111-8111-111111111111',
    name: 'Espresso Doble de Origen',
    description: 'Extracción doble de grano 100% Arábica con notas a chocolate amargo, caramelo tostado y acidez brillante.',
    base_price: 3600,
    image_url: 'https://images.unsplash.com/photo-1510591509098-f4fdc6d0ff04?w=800&auto=format&fit=crop&q=80',
    modifiers: [
      {
        name: 'Variedad de Grano',
        required: true,
        max_select: 1,
        options: [
          { name: 'Colombia Huila (Chocolate y Avellana)', price: 0 },
          { name: 'Etiopía Yirgacheffe (Floral y Cítrico)', price: 500 },
        ],
      },
    ],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'd2222222-3333-4111-8111-111111111111',
    business_id: MOCK_CAFE_BUSINESS.id,
    category_id: 'c1111111-7777-4111-8111-111111111111',
    name: 'Cold Brew Nitro 350ml',
    description: 'Infusión lenta en frío durante 18 horas servido por canilla con nitrógeno para una textura cremosa tipo cerveza stout.',
    base_price: 5200,
    image_url: 'https://images.unsplash.com/photo-1517701550927-30cf4ba1dba5?w=800&auto=format&fit=crop&q=80',
    modifiers: [
      {
        name: 'Variante',
        required: true,
        max_select: 1,
        options: [
          { name: 'Clásico Nitro Negro', price: 0 },
          { name: 'Sweet Cream Vainilla Bourbon', price: 600 },
        ],
      },
    ],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'd2222222-4444-4111-8111-111111111111',
    business_id: MOCK_CAFE_BUSINESS.id,
    category_id: 'c1111111-5555-4111-8111-111111111111',
    name: 'Avocado Toast & Huevo Poché',
    description: 'Pan de masa madre de centeno tostado, palta hass pisada con lima, queso crema artesanal y dos huevos de campo poché.',
    base_price: 8500,
    image_url: 'https://images.unsplash.com/photo-1525351484163-7529414344d8?w=800&auto=format&fit=crop&q=80',
    modifiers: [
      {
        name: 'Agregados de Brunch',
        required: false,
        max_select: 3,
        options: [
          { name: 'Salmón Ahumado Gravlax', price: 2500 },
          { name: 'Panceta Crocante', price: 1400 },
          { name: 'Queso Halloumi a la Plancha', price: 1600 },
        ],
      },
    ],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'd2222222-5555-4111-8111-111111111111',
    business_id: MOCK_CAFE_BUSINESS.id,
    category_id: 'c1111111-6666-4111-8111-111111111111',
    name: 'Croissant Francés de Almendras',
    description: 'Hojaldre francés 100% manteca laminado a mano, relleno con crema frangipane y cubierto de almendras tostadas fileteadas.',
    base_price: 4400,
    image_url: 'https://images.unsplash.com/photo-1555507036-ab1f4038808a?w=800&auto=format&fit=crop&q=80',
    modifiers: [],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'd2222222-6666-4111-8111-111111111111',
    business_id: MOCK_CAFE_BUSINESS.id,
    category_id: 'c1111111-6666-4111-8111-111111111111',
    name: 'Cinnamon Roll con Frosting',
    description: 'Rol de masa brioche enrollada con canela de Ceilán y azúcar mascabo, bañado en tibio glaseado de queso crema.',
    base_price: 4200,
    image_url: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=800&auto=format&fit=crop&q=80',
    modifiers: [],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'd2222222-7777-4111-8111-111111111111',
    business_id: MOCK_CAFE_BUSINESS.id,
    category_id: 'c1111111-7777-4111-8111-111111111111',
    name: 'Iced Matcha Latte Japonés',
    description: 'Té verde matcha ceremonial de Uji, batido con leche fría emulsionada y un toque sutil de miel orgánica.',
    base_price: 5500,
    image_url: 'https://images.unsplash.com/photo-1536256263959-770b48d82b0a?w=800&auto=format&fit=crop&q=80',
    modifiers: [
      {
        name: 'Tipo de Leche',
        required: true,
        max_select: 1,
        options: [
          { name: 'Leche Entera', price: 0 },
          { name: 'Leche Descremada', price: 0 },
          { name: 'Leche de Almendras', price: 700 },
          { name: 'Leche de Avena Barista', price: 800 },
        ],
      },
    ],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
];

export const MOCK_CAFE_BRANCH_PRODUCTS: BranchProduct[] = MOCK_CAFE_PRODUCTS.map((prod) => ({
  id: prod.id.replace(/^d/, 'f'),
  branch_id: MOCK_CAFE_BRANCHES[0].id,
  product_id: prod.id,
  is_visible: true,
  is_available: true,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
  product: prod,
}));

export const MOCK_CAFE_ORDERS: Order[] = [
  {
    id: 'e2222222-1111-4111-8111-111111111111',
    order_number: 201,
    business_id: MOCK_CAFE_BUSINESS.id,
    branch_id: MOCK_CAFE_BRANCHES[0].id,
    order_type: 'dine_in',
    table_number: '4',
    customer_name: 'Valeria Rossi',
    customer_phone: '+54 9 11 5555-7777',
    delivery_address: null,
    delivery_lat: null,
    delivery_lng: null,
    payment_method: 'mercadopago',
    payment_status: 'confirmed',
    cash_amount: null,
    change_due: null,
    total_amount: 9200,
    status: 'preparing',
    route_id: null,
    stop_order: null,
    delivery_notes: null,
    items: [
      {
        product_id: 'd2222222-1111-4111-8111-111111111111',
        name: 'Flat White Doble Shot',
        base_price: 4800,
        unit_price: 4800,
        quantity: 1,
        subtotal: 4800,
        selected_modifiers: [
          { group_name: 'Tipo de Leche', option_name: 'Leche de Avena Barista', price: 800 },
        ],
      },
      {
        product_id: 'd2222222-5555-4111-8111-111111111111',
        name: 'Croissant Francés de Almendras',
        base_price: 4400,
        unit_price: 4400,
        quantity: 1,
        subtotal: 4400,
        selected_modifiers: [],
      },
    ],
    created_at: new Date(Date.now() - 5 * 60000).toISOString(),
    updated_at: new Date(Date.now() - 2 * 60000).toISOString(),
  },
];

export function isDemoSlug(slug?: string | null): boolean {
  if (!slug) return false;
  return slug === 'mankerz-burger' || slug === 'mankerz-cafe';
}

export function getDeletedBranchIds(businessId?: string, slug?: string): string[] {
  if (typeof window === 'undefined') return [];
  const set = new Set<string>();

  const checkKey = (key: string) => {
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          parsed.forEach((id) => {
            if (typeof id === 'string') set.add(id);
          });
        }
      }
    } catch (e) {}
  };

  checkKey('mankerz_all_deleted_branches');
  checkKey('mankerz_deleted_branches');
  if (businessId) checkKey(`mankerz_deleted_branches_${businessId}`);
  if (slug) checkKey(`mankerz_deleted_branches_${slug}`);

  return Array.from(set);
}

export function recordDeletedBranchId(branchId: string, businessId?: string, slug?: string): void {
  if (typeof window === 'undefined') return;

  const saveToKey = (key: string) => {
    try {
      const raw = localStorage.getItem(key);
      const list: string[] = raw ? JSON.parse(raw) : [];
      if (!list.includes(branchId)) {
        list.push(branchId);
        localStorage.setItem(key, JSON.stringify(list));
      }
    } catch (e) {}
  };

  saveToKey('mankerz_all_deleted_branches');
  saveToKey('mankerz_deleted_branches');
  if (businessId) saveToKey(`mankerz_deleted_branches_${businessId}`);
  if (slug) saveToKey(`mankerz_deleted_branches_${slug}`);
}

// Multi-tenant helper to retrieve initial dataset by business slug
export function getBusinessData(slug: string) {
  if (slug === 'mankerz-cafe') {
    return {
      business: MOCK_CAFE_BUSINESS,
      branches: MOCK_CAFE_BRANCHES,
      categories: MOCK_CAFE_CATEGORIES,
      products: MOCK_CAFE_PRODUCTS,
      branchProducts: MOCK_CAFE_BRANCH_PRODUCTS,
      orders: MOCK_CAFE_ORDERS,
    };
  }

  if (slug === 'mankerz-burger') {
    return {
      business: MOCK_BUSINESS,
      branches: MOCK_BRANCHES,
      categories: MOCK_CATEGORIES,
      products: MOCK_PRODUCTS,
      branchProducts: MOCK_BRANCH_PRODUCTS,
      orders: MOCK_ORDERS,
    };
  }

  // Any custom or newly registered business starts 100% EMPTY for admin/staff to load from scratch!
  const cleanBusiness: Business = {
    id: generateUUID(),
    name: slug
      ? slug
          .split('-')
          .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
          .join(' ')
      : 'Mi Restaurante',
    slug: slug || 'mi-restaurante',
    logo_url: null,
    accent_color: '#FACC15',
    owner_id: null,
    status: 'active',
    subscription_ends_at: new Date(Date.now() + 14 * 86400000).toISOString(),
    grace_period_ends_at: new Date(Date.now() + 19 * 86400000).toISOString(),
    payment_status: 'paid',
    mp_access_token: null,
    transfer_alias: null,
    transfer_cbu: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  return {
    business: cleanBusiness,
    branches: [] as Branch[],
    categories: [] as Category[],
    products: [] as Product[],
    branchProducts: [] as BranchProduct[],
    orders: [] as Order[],
  };
}
