'use client';

import React, { useState, useEffect, useMemo, Suspense } from 'react';
import Image from 'next/image';
import { useParams, useSearchParams } from 'next/navigation';
import {
  MapPin,
  UtensilsCrossed,
  Utensils,
  ShoppingBag,
  Bike,
  Store,
  ChevronDown,
  Info,
  Clock,
  Sparkles,
  ExternalLink,
} from 'lucide-react';
import {
  Business,
  Branch,
  Category,
  Product,
  BranchProduct,
  OrderItem,
  OrderType,
} from '@/types/database';
import { formatCurrency } from '@/lib/utils/format';
import { getGoogleMapsUrl } from '@/lib/utils/geo';
import { useCart } from '@/context/CartContext';
import ProductModal from '@/components/customer/ProductModal';
import CheckoutModal from '@/components/customer/CheckoutModal';
import BottomBar from '@/components/customer/BottomBar';
import ActiveOrderWidget from '@/components/customer/ActiveOrderWidget';
import {
  MOCK_BUSINESS,
  MOCK_BRANCHES,
  MOCK_CATEGORIES,
  MOCK_PRODUCTS,
  MOCK_BRANCH_PRODUCTS,
  getBusinessData,
  getDeletedBranchIds,
} from '@/lib/mockData';
import { createClient } from '@/lib/supabase/client';

function StorefrontContent() {
  const routeParams = useParams();
  const searchParams = useSearchParams();

  const negocio = (routeParams?.negocio as string) || 'mankerz-burger';
  const initialTenantData = getBusinessData(negocio);
  const branchParam = searchParams.get('branch');
  const mesaParam = searchParams.get('mesa');

  const {
    addItem,
    setBusinessSlug,
    setBranchId,
    setTableNumber,
    orderType,
    setOrderType,
    tableNumber,
  } = useCart();

  // Data states
  const [business, setBusiness] = useState<Business>(initialTenantData.business);
  const [branches, setBranches] = useState<Branch[]>(() => {
    const deleted = getDeletedBranchIds(initialTenantData.business.id, negocio);
    return (initialTenantData.branches || []).filter((b) => !deleted.includes(b.id));
  });
  const [selectedBranchId, setSelectedBranchId] = useState<string>(() => {
    const deleted = getDeletedBranchIds(initialTenantData.business.id, negocio);
    const active = (initialTenantData.branches || []).filter((b) => !deleted.includes(b.id));
    return branchParam || active[0]?.id || '';
  });
  const [categories, setCategories] = useState<Category[]>(initialTenantData.categories);
  const [products, setProducts] = useState<Product[]>(initialTenantData.products);
  const [branchProducts, setBranchProducts] = useState<BranchProduct[]>(initialTenantData.branchProducts);
  const [activeCategory, setActiveCategory] = useState<string>('all');

  // UI Modals
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [isBranchSelectorOpen, setIsBranchSelectorOpen] = useState(false);

  // Sync initial params
  useEffect(() => {
    setBusinessSlug(negocio);
    if (mesaParam) {
      setTableNumber(mesaParam);
      setOrderType('dine_in');
    }
  }, [negocio, mesaParam, setBusinessSlug, setTableNumber, setOrderType]);

  // Load real business data from Supabase if connected
  useEffect(() => {
    async function loadData() {
      const fallback = getBusinessData(negocio);
      try {
        const supabase = createClient();
        const { data: bizData } = await supabase
          .from('businesses')
          .select('*')
          .eq('slug', negocio)
          .single();

        const deletedBranchIds = getDeletedBranchIds(bizData?.id || fallback.business.id, negocio);

        if (bizData) {
          setBusiness(bizData);

          const { data: brData } = await supabase
            .from('branches')
            .select('*')
            .eq('business_id', bizData.id)
            .eq('is_active', true);

          const loadedBranches = (brData || []).filter((b) => !deletedBranchIds.includes(b.id));
          setBranches(loadedBranches);
          if (!branchParam) {
            setSelectedBranchId(loadedBranches.length > 0 ? loadedBranches[0].id : '');
          }

          const { data: catData } = await supabase
            .from('categories')
            .select('*')
            .eq('business_id', bizData.id)
            .order('sort_order', { ascending: true });

          setCategories(catData || []);

          const { data: prodData } = await supabase
            .from('products')
            .select('*')
            .eq('business_id', bizData.id);

          setProducts(prodData || []);

          const activeBrId = branchParam || (loadedBranches.length > 0 ? loadedBranches[0].id : selectedBranchId);
          if (activeBrId) {
            const { data: bpData } = await supabase
              .from('branch_products')
              .select('*')
              .eq('branch_id', activeBrId);

            setBranchProducts(bpData || []);
          } else {
            setBranchProducts([]);
          }
        } else {
          // Use multi-tenant fallback data for this business slug
          const fallbackBranches = (fallback.branches || []).filter((b) => !deletedBranchIds.includes(b.id));
          setBusiness(fallback.business);
          setBranches(fallbackBranches);
          setCategories(fallback.categories);
          setProducts(fallback.products);
          setBranchProducts(fallback.branchProducts);
          if (!branchParam) {
            setSelectedBranchId(fallbackBranches.length > 0 ? fallbackBranches[0].id : '');
          }
        }
      } catch (err) {
        console.warn('Using mock storefront data:', err);
        const deletedBranchIds = getDeletedBranchIds(fallback.business.id, negocio);
        const fallbackBranches = (fallback.branches || []).filter((b) => !deletedBranchIds.includes(b.id));
        setBusiness(fallback.business);
        setBranches(fallbackBranches);
        setCategories(fallback.categories);
        setProducts(fallback.products);
        setBranchProducts(fallback.branchProducts);
        if (!branchParam) {
          setSelectedBranchId(fallbackBranches.length > 0 ? fallbackBranches[0].id : '');
        }
      }
    }

    loadData();
  }, [negocio, branchParam, selectedBranchId]);

  const currentBranch = useMemo(() => {
    return (
      branches.find((b) => b.id === selectedBranchId) ||
      branches[0] ||
      MOCK_BRANCHES[0]
    );
  }, [branches, selectedBranchId]);

  useEffect(() => {
    if (currentBranch) {
      setBranchId(currentBranch.id);
    }
  }, [currentBranch, setBranchId]);

  // Filter products by branch visibility
  const availableProducts = useMemo(() => {
    return products.map((prod) => {
      const bp = branchProducts.find((item) => item.product_id === prod.id);
      return {
        ...prod,
        is_visible: bp ? bp.is_visible : true,
        is_available: bp ? bp.is_available : true,
      };
    }).filter((p) => p.is_visible);
  }, [products, branchProducts]);

  const filteredProducts = useMemo(() => {
    if (activeCategory === 'all') return availableProducts;
    return availableProducts.filter((p) => p.category_id === activeCategory);
  }, [availableProducts, activeCategory]);

  const handleOpenProduct = (product: Product) => {
    setSelectedProduct(product);
    setIsProductModalOpen(true);
  };

  const handleAddToCart = (item: OrderItem) => {
    addItem(item);
  };

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100 pb-28">
      {/* Top Header / Store Branding */}
      <header className="sticky top-0 z-30 bg-[#09090B]/90 backdrop-blur-md border-b border-zinc-800/80">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="relative w-10 h-10 rounded-2xl overflow-hidden border border-zinc-700 bg-zinc-800 flex-shrink-0">
              {business.logo_url ? (
                <Image
                  src={business.logo_url}
                  alt={business.name}
                  fill
                  className="object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center font-bold text-accent text-lg">
                  {business.name.charAt(0)}
                </div>
              )}
            </div>
            <div>
              <h1 className="text-base font-bold text-white tracking-tight flex items-center gap-1.5">
                {business.name}
              </h1>
              {/* Branch Selector Dropdown Trigger */}
              <button
                onClick={() => setIsBranchSelectorOpen(true)}
                className="flex items-center gap-1 text-xs text-zinc-400 hover:text-accent transition"
              >
                <MapPin className="w-3 h-3 text-accent" />
                <span className="truncate max-w-[200px]">{currentBranch.name}</span>
                <ChevronDown className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* Dine-In Mesa Tag if active */}
          {tableNumber && (
            <div className="px-3 py-1 bg-blue-500/10 border border-blue-500/30 rounded-full flex items-center gap-1.5 text-xs text-blue-400 font-semibold">
              <UtensilsCrossed className="w-3.5 h-3.5" />
              <span>Mesa {tableNumber}</span>
            </div>
          )}
        </div>
      </header>

      {/* Hero Banner with Store Details */}
      <div className="max-w-4xl mx-auto px-4 pt-6 pb-4">
        <div className="bg-[#18181B] border border-zinc-800 rounded-3xl p-5 sm:p-6 shadow-xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-64 h-64 bg-accent/5 rounded-full blur-3xl pointer-events-none" />

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Abierto ahora
                </span>
                <span className="text-xs text-zinc-400 flex items-center gap-1">
                  <Clock className="w-3 h-3 text-zinc-500" />
                  30-45 min
                </span>
              </div>
              <a
                href={getGoogleMapsUrl(currentBranch.address, currentBranch.lat, currentBranch.lng)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs text-zinc-300 hover:text-accent transition duration-150 group mt-1"
                title="Tocar para ver la ubicación en Google Maps"
              >
                <MapPin className="w-3.5 h-3.5 text-accent flex-shrink-0 group-hover:scale-110 transition-transform" />
                <span className="underline decoration-zinc-700 underline-offset-4 group-hover:decoration-accent font-medium">
                  {currentBranch.address}
                </span>
                <ExternalLink className="w-3 h-3 text-zinc-500 group-hover:text-accent transition-colors flex-shrink-0" />
              </a>
            </div>

            {/* Modalities Available Pills */}
            <div className="flex items-center gap-1.5">
              {currentBranch.enable_delivery && (
                <span className="px-3 py-1.5 rounded-full text-xs font-medium bg-zinc-900 border border-zinc-800 text-zinc-300 flex items-center gap-1.5">
                  <Bike className="w-3.5 h-3.5 text-accent" /> Delivery
                </span>
              )}
              {currentBranch.enable_takeaway && (
                <span className="px-3 py-1.5 rounded-full text-xs font-medium bg-zinc-900 border border-zinc-800 text-zinc-300 flex items-center gap-1.5">
                  <Store className="w-3.5 h-3.5 text-emerald-400" /> Retiro
                </span>
              )}
              {currentBranch.enable_dine_in && (
                <span className="px-3 py-1.5 rounded-full text-xs font-medium bg-zinc-900 border border-zinc-800 text-zinc-300 flex items-center gap-1.5">
                  <UtensilsCrossed className="w-3.5 h-3.5 text-blue-400" /> Salón
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Category Pills Bar (Horizontal Scroll) */}
      <div className="sticky top-[61px] z-20 bg-[#09090B]/95 backdrop-blur-md border-b border-zinc-800/80 py-3">
        <div className="max-w-4xl mx-auto px-4 flex items-center gap-2 overflow-x-auto no-scrollbar">
          <button
            onClick={() => setActiveCategory('all')}
            className={`py-2 px-4 rounded-full text-xs font-bold transition flex-shrink-0 ${
              activeCategory === 'all'
                ? 'bg-accent text-black shadow-md shadow-accent/20'
                : 'bg-zinc-900 text-zinc-400 border border-zinc-800 hover:text-white'
            }`}
          >
            Todos los platos
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setActiveCategory(cat.id)}
              className={`py-2 px-4 rounded-full text-xs font-bold transition flex-shrink-0 ${
                activeCategory === cat.id
                  ? 'bg-accent text-black shadow-md shadow-accent/20'
                  : 'bg-zinc-900 text-zinc-400 border border-zinc-800 hover:text-white'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      {/* Products Grid */}
      <main className="max-w-4xl mx-auto px-4 pt-6">
        {filteredProducts.length === 0 ? (
          <div className="text-center py-16 px-4 bg-[#18181B] border border-zinc-800/80 rounded-3xl space-y-3">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-500">
              <ShoppingBag className="w-6 h-6 text-accent" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Menú en preparación</h3>
              <p className="text-xs text-zinc-400 max-w-sm mx-auto mt-1">
                Este negocio está preparando su catálogo. Pronto vas a poder ver y pedir todos sus platos acá.
              </p>
            </div>
            {business.slug && (
              <a
                href={`/${business.slug}/admin`}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white text-xs font-semibold rounded-xl transition"
              >
                ¿Sos el administrador? Cargar productos
              </a>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {filteredProducts.map((product) => {
              const isOutOfStock = !product.is_available;
              return (
                <div
                  key={product.id}
                  onClick={() => !isOutOfStock && handleOpenProduct(product)}
                  className={`group bg-[#18181B] border border-zinc-800 rounded-3xl p-4 flex gap-4 transition duration-200 shadow-md ${
                    isOutOfStock
                      ? 'opacity-60 cursor-not-allowed'
                      : 'hover:border-zinc-700 hover:bg-[#1c1c20] cursor-pointer'
                  }`}
                >
                  {/* Product Info */}
                  <div className="flex-1 flex flex-col justify-between">
                    <div>
                      <h3 className="font-bold text-white text-base group-hover:text-accent transition">
                        {product.name}
                      </h3>
                      {product.description && (
                        <p className="text-zinc-400 text-xs mt-1 line-clamp-2 leading-relaxed">
                          {product.description}
                        </p>
                      )}
                    </div>

                    <div className="pt-3 flex items-center justify-between">
                      <span className="font-extrabold text-accent text-base">
                        {formatCurrency(product.base_price)}
                      </span>
                      {isOutOfStock ? (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-red-500/20 text-red-400 border border-red-500/30">
                          Agotado
                        </span>
                      ) : (
                        <span className="text-xs font-semibold text-zinc-400 group-hover:text-white flex items-center gap-1 transition">
                          Personalizar +
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Product Image Container */}
                  <div className="relative w-28 h-28 rounded-2xl overflow-hidden bg-zinc-900 border border-zinc-800 flex-shrink-0">
                    {product.image_url ? (
                      <Image
                        src={product.image_url}
                        alt={product.name}
                        fill
                        className="object-cover group-hover:scale-105 transition duration-300"
                        sizes="112px"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-zinc-600">
                        <Utensils className="w-8 h-8" />
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Branch Selector Modal */}
      {isBranchSelectorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-[#18181B] border border-zinc-800 w-full max-w-md rounded-3xl p-6 shadow-2xl">
            <h2 className="text-lg font-bold text-white mb-2">Selecciona tu Sucursal</h2>
            <p className="text-xs text-zinc-400 mb-4">
              Elige el local más cercano para ver disponibilidad y calcular la entrega.
            </p>
            <div className="space-y-2.5">
              {branches.map((b) => (
                <button
                  key={b.id}
                  onClick={() => {
                    setSelectedBranchId(b.id);
                    setIsBranchSelectorOpen(false);
                  }}
                  className={`w-full text-left p-3.5 rounded-2xl border transition flex items-center justify-between ${
                    b.id === selectedBranchId
                      ? 'bg-accent/10 border-accent text-accent font-semibold'
                      : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                  }`}
                >
                  <div className="flex-1 pr-2">
                    <span className="text-sm font-bold block">{b.name}</span>
                    <a
                      href={getGoogleMapsUrl(b.address, b.lat, b.lng)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="text-xs text-zinc-400 hover:text-accent inline-flex items-center gap-1 underline decoration-zinc-700 hover:decoration-accent mt-0.5"
                      title="Ver en Google Maps"
                    >
                      <MapPin className="w-3 h-3 text-accent flex-shrink-0" />
                      <span>{b.address}</span>
                      <ExternalLink className="w-2.5 h-2.5 text-zinc-500" />
                    </a>
                  </div>
                  {b.id === selectedBranchId && (
                    <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-accent text-black">
                      Activa
                    </span>
                  )}
                </button>
              ))}
            </div>
            <button
              onClick={() => setIsBranchSelectorOpen(false)}
              className="mt-5 w-full py-2.5 text-xs text-zinc-400 hover:text-white transition"
            >
              Cerrar
            </button>
          </div>
        </div>
      )}

      {/* Product Customizer Modal */}
      <ProductModal
        product={selectedProduct}
        isOpen={isProductModalOpen}
        onClose={() => setIsProductModalOpen(false)}
        onAddToCart={handleAddToCart}
      />

      {/* Checkout Drawer / Modal */}
      <CheckoutModal
        isOpen={isCheckoutOpen}
        onClose={() => setIsCheckoutOpen(false)}
        business={business}
        selectedBranch={currentBranch}
      />

      {/* Minimalist Live Order Status Tracker (Delivery, Retiro y Salón) */}
      <ActiveOrderWidget businessSlug={negocio} />

      {/* Mobile-first Persistent Bottom Bar */}
      <BottomBar onOpenCheckout={() => setIsCheckoutOpen(true)} />
    </div>
  );
}

export default function CustomerStorefront() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#09090B] flex items-center justify-center text-zinc-500">
          <div className="w-8 h-8 border-2 border-accent border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <StorefrontContent />
    </Suspense>
  );
}

