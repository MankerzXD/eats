'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useParams } from 'next/navigation';
import { Layers, Tag, MapPin, QrCode, CreditCard } from 'lucide-react';
import AdminNav from '@/components/admin/AdminNav';
import BranchManager from '@/components/admin/BranchManager';
import ProductCatalogManager from '@/components/admin/ProductCatalogManager';
import CategoryManager from '@/components/admin/CategoryManager';
import QRGenerator from '@/components/admin/QRGenerator';
import PaymentStaffConfig from '@/components/admin/PaymentStaffConfig';
import {
  MOCK_BUSINESS,
  MOCK_BRANCHES,
  MOCK_CATEGORIES,
  MOCK_PRODUCTS,
  MOCK_BRANCH_PRODUCTS,
  getBusinessData,
} from '@/lib/mockData';
import { Business, Branch, Category, Product, BranchProduct } from '@/types/database';
import { createClient } from '@/lib/supabase/client';

function AdminContent() {
  const routeParams = useParams();
  const negocio = (routeParams?.negocio as string) || 'mankerz-burger';
  const initialData = getBusinessData(negocio);

  const [activeTab, setActiveTab] = useState<'catalog' | 'categories' | 'branches' | 'qr' | 'settings'>('catalog');
  const [business, setBusiness] = useState<Business>(initialData.business);
  const [branches, setBranches] = useState<Branch[]>(initialData.branches);
  const [categories, setCategories] = useState<Category[]>(initialData.categories);
  const [products, setProducts] = useState<Product[]>(initialData.products);
  const [branchProducts, setBranchProducts] = useState<BranchProduct[]>(initialData.branchProducts);

  useEffect(() => {
    async function loadData() {
      const fallback = getBusinessData(negocio);
      try {
        const supabase = createClient();
        const { data: biz } = await supabase
          .from('businesses')
          .select('*')
          .eq('slug', negocio)
          .single();

        if (biz) {
          setBusiness(biz);
          const { data: br } = await supabase
            .from('branches')
            .select('*')
            .eq('business_id', biz.id);

          const deletedIds = typeof window !== 'undefined'
            ? JSON.parse(localStorage.getItem(`mankerz_deleted_branches_${biz.id}`) || '[]')
            : [];

          setBranches((br || []).filter((b) => !deletedIds.includes(b.id)));

          const { data: cat } = await supabase
            .from('categories')
            .select('*')
            .eq('business_id', biz.id)
            .order('sort_order');
          setCategories(cat || []);

          const { data: pr } = await supabase
            .from('products')
            .select('*')
            .eq('business_id', biz.id);
          setProducts(pr || []);

          const brIds = (br || []).map((b) => b.id);
          if (brIds.length > 0) {
            const { data: bp } = await supabase
              .from('branch_products')
              .select('*')
              .in('branch_id', brIds);
            setBranchProducts(bp || []);
          } else {
            setBranchProducts([]);
          }
        } else {
          const deletedIds = typeof window !== 'undefined'
            ? JSON.parse(localStorage.getItem(`mankerz_deleted_branches_${fallback.business.id}`) || '[]')
            : [];
          setBusiness(fallback.business);
          setBranches(fallback.branches.filter((b) => !deletedIds.includes(b.id)));
          setCategories(fallback.categories);
          setProducts(fallback.products);
          setBranchProducts(fallback.branchProducts);
        }
      } catch (err) {
        console.warn('Admin page loaded with mock store data:', err);
        const deletedIds = typeof window !== 'undefined'
          ? JSON.parse(localStorage.getItem(`mankerz_deleted_branches_${fallback.business.id}`) || '[]')
          : [];
        setBusiness(fallback.business);
        setBranches(fallback.branches.filter((b) => !deletedIds.includes(b.id)));
        setCategories(fallback.categories);
        setProducts(fallback.products);
        setBranchProducts(fallback.branchProducts);
      }
    }
    loadData();
  }, [negocio]);

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100 pb-16">
      <AdminNav negocio={negocio} branches={branches} />

      <main className="max-w-7xl mx-auto px-4 pt-6 space-y-6">
        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 border-b border-zinc-800 pb-4 overflow-x-auto no-scrollbar">
          <button
            onClick={() => setActiveTab('catalog')}
            className={`py-2 px-3.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 flex-shrink-0 ${
              activeTab === 'catalog'
                ? 'bg-accent text-black shadow-md shadow-accent/20'
                : 'bg-zinc-900 text-zinc-400 hover:text-white border border-zinc-800'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Catálogo y Matriz</span>
          </button>

          <button
            onClick={() => setActiveTab('categories')}
            className={`py-2 px-3.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 flex-shrink-0 ${
              activeTab === 'categories'
                ? 'bg-accent text-black shadow-md shadow-accent/20'
                : 'bg-zinc-900 text-zinc-400 hover:text-white border border-zinc-800'
            }`}
          >
            <Tag className="w-3.5 h-3.5" />
            <span>Categorías</span>
          </button>

          <button
            onClick={() => setActiveTab('branches')}
            className={`py-2 px-3.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 flex-shrink-0 ${
              activeTab === 'branches'
                ? 'bg-accent text-black shadow-md shadow-accent/20'
                : 'bg-zinc-900 text-zinc-400 hover:text-white border border-zinc-800'
            }`}
          >
            <MapPin className="w-3.5 h-3.5" />
            <span>Sucursales y Canales</span>
          </button>

          <button
            onClick={() => setActiveTab('qr')}
            className={`py-2 px-3.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 flex-shrink-0 ${
              activeTab === 'qr'
                ? 'bg-accent text-black shadow-md shadow-accent/20'
                : 'bg-zinc-900 text-zinc-400 hover:text-white border border-zinc-800'
            }`}
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>Códigos QR</span>
          </button>

          <button
            onClick={() => setActiveTab('settings')}
            className={`py-2 px-3.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 flex-shrink-0 ${
              activeTab === 'settings'
                ? 'bg-accent text-black shadow-md shadow-accent/20'
                : 'bg-zinc-900 text-zinc-400 hover:text-white border border-zinc-800'
            }`}
          >
            <CreditCard className="w-3.5 h-3.5" />
            <span>Pagos y Equipo</span>
          </button>
        </div>

        {/* Tab Views */}
        {activeTab === 'catalog' && (
          <ProductCatalogManager
            businessId={business.id}
            initialProducts={products}
            categories={categories}
            branches={branches}
            initialBranchProducts={branchProducts}
            onUpdateProducts={setProducts}
          />
        )}

        {activeTab === 'categories' && (
          <CategoryManager
            businessId={business.id}
            categories={categories}
            onUpdateCategories={setCategories}
          />
        )}

        {activeTab === 'branches' && (
          <BranchManager
            businessId={business.id}
            initialBranches={branches}
            onUpdateBranches={setBranches}
          />
        )}

        {activeTab === 'qr' && <QRGenerator negocio={negocio} branches={branches} />}

        {activeTab === 'settings' && (
          <PaymentStaffConfig business={business} onUpdateBusiness={setBusiness} />
        )}
      </main>
    </div>
  );
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#09090B] flex items-center justify-center text-zinc-500">
          <div className="w-8 h-8 border-2 border-accent border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <AdminContent />
    </Suspense>
  );
}

