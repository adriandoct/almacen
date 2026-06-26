'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { getInventoryService, Producto, Movimiento } from '@/services/db';
import PricingSimulator from '@/components/PricingSimulator';
import InventoryManager from '@/components/InventoryManager';
import Ledger from '@/components/Ledger';
import Auditor from '@/components/Auditor';
import { TrendingUp, Package, Layers, ShieldCheck, Database, CloudLightning } from 'lucide-react';

type Tab = 'pricing' | 'inventory' | 'ledger' | 'audit';

export default function DashboardPage() {
  const [activeTab, setActiveTab] = useState<Tab>('pricing');
  const [productos, setProductos] = useState<Producto[]>([]);
  const [movimientos, setMovimientos] = useState<Movimiento[]>([]);
  const [loading, setLoading] = useState(true);
  const [dbMode, setDbMode] = useState<{ isSupabase: boolean; loaded: boolean }>({ isSupabase: false, loaded: false });

  const service = getInventoryService();

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const prods = await service.obtenerProductos();
      const movs = await service.obtenerMovimientos();
      setProductos(prods);
      setMovimientos(movs);
      setDbMode({ isSupabase: service.isSupabase, loaded: true });
    } catch (e) {
      console.error('Error cargando datos en Dashboard:', e);
    } finally {
      setLoading(false);
    }
  }, [service]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadData();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadData]);

  return (
    <div className="relative min-h-screen bg-[hsl(var(--bg-base))] text-white overflow-hidden pb-12">
      
      {/* Glows de fondo decorativos */}
      <div className="glow-orb glow-orb-primary"></div>
      <div className="glow-orb glow-orb-secondary"></div>

      {/* Header Superior */}
      <header className="sticky top-0 z-40 w-full border-b border-[hsl(var(--border-light))] bg-[rgba(9,13,22,0.75)] backdrop-blur-md px-6 py-4 flex flex-col sm:flex-row justify-between items-center gap-4">
        
        {/* Logo / Nombre */}
        <div className="flex items-center gap-2">
          <div className="relative h-9 w-9 rounded-xl bg-gradient-to-tr from-[hsl(var(--color-primary))] to-[hsl(var(--color-secondary))] flex items-center justify-center shadow-[0_0_15px_hsla(var(--glow-primary))]">
            <Package className="text-slate-950 font-bold" size={20} />
          </div>
          <div>
            <h1 className="text-xl font-extrabold tracking-tight">
              INVENTA<span className="text-[hsl(var(--color-primary))]">.</span>
            </h1>
            <p className="text-[10px] text-[hsl(var(--text-muted))] tracking-wider uppercase font-bold">Control & Pricing inteligente</p>
          </div>
        </div>

        {/* Estatus del Motor de Base de Datos */}
        {dbMode.loaded && (
          <div className="flex items-center gap-2.5">
            {dbMode.isSupabase ? (
              <span className="inline-flex items-center gap-1.5 bg-cyan-950 bg-opacity-40 border border-cyan-800 text-cyan-400 px-3 py-1 rounded-full text-xxs font-bold shadow-[0_0_10px_rgba(0,242,254,0.15)]">
                <CloudLightning size={12} />
                Nube: Supabase Conectado
              </span>
            ) : (
              <span 
                title="Para conectar Supabase, ingresa las variables NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY en tu .env"
                className="inline-flex items-center gap-1.5 bg-amber-950 bg-opacity-40 border border-amber-800 text-amber-400 px-3 py-1 rounded-full text-xxs font-bold cursor-help"
              >
                <Database size={12} />
                Modo: LocalStorage (Fallback)
              </span>
            )}
          </div>
        )}
      </header>

      {/* Contenedor Principal Layout */}
      <main className="max-w-7xl mx-auto px-6 mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 relative z-10">
        
        {/* Navegación Sidebar (Pestañas) */}
        <nav className="lg:col-span-3 flex flex-row lg:flex-col gap-2 overflow-x-auto lg:overflow-x-visible pb-3 lg:pb-0 scrollbar-none">
          <button
            onClick={() => setActiveTab('pricing')}
            className={`btn text-sm w-full py-3 px-4 justify-start flex-shrink-0 ${
              activeTab === 'pricing' 
                ? 'btn-primary' 
                : 'btn-secondary text-[hsl(var(--text-secondary))]'
            }`}
          >
            <TrendingUp size={16} />
            Simulador de Precios
          </button>

          <button
            onClick={() => setActiveTab('inventory')}
            className={`btn text-sm w-full py-3 px-4 justify-start flex-shrink-0 ${
              activeTab === 'inventory' 
                ? 'btn-primary' 
                : 'btn-secondary text-[hsl(var(--text-secondary))]'
            }`}
          >
            <Package size={16} />
            Inventario & Stock
          </button>

          <button
            onClick={() => setActiveTab('ledger')}
            className={`btn text-sm w-full py-3 px-4 justify-start flex-shrink-0 ${
              activeTab === 'ledger' 
                ? 'btn-primary' 
                : 'btn-secondary text-[hsl(var(--text-secondary))]'
            }`}
          >
            <Layers size={16} />
            Libro de Movimientos
          </button>

          <button
            onClick={() => setActiveTab('audit')}
            className={`btn text-sm w-full py-3 px-4 justify-start flex-shrink-0 ${
              activeTab === 'audit' 
                ? 'btn-primary' 
                : 'btn-secondary text-[hsl(var(--text-secondary))]'
            }`}
          >
            <ShieldCheck size={16} />
            Auditoría Doble Vía
          </button>
        </nav>

        {/* Panel de Contenido Activo */}
        <div className="lg:col-span-9">
          {loading && productos.length === 0 ? (
            <div className="glass-card py-20 text-center flex flex-col items-center justify-center">
              <div className="relative flex items-center justify-center mb-4">
                <div className="absolute w-12 h-12 border-4 border-[hsl(var(--color-primary))] border-t-transparent rounded-full animate-spin"></div>
                <Package className="text-slate-400" size={24} />
              </div>
              <p className="text-sm text-[hsl(var(--text-secondary))]">Cargando base de datos y ledger...</p>
            </div>
          ) : (
            <>
              {activeTab === 'pricing' && (
                <PricingSimulator 
                  service={service} 
                  productos={productos} 
                  refreshData={loadData} 
                />
              )}

              {activeTab === 'inventory' && (
                <InventoryManager 
                  service={service} 
                  productos={productos} 
                  refreshData={loadData} 
                />
              )}

              {activeTab === 'ledger' && (
                <Ledger 
                  movements={movimientos} 
                  refreshData={loadData} 
                />
              )}

              {activeTab === 'audit' && (
                <Auditor 
                  service={service} 
                  refreshData={loadData} 
                />
              )}
            </>
          )}
        </div>

      </main>

      {/* Footer */}
      <footer className="max-w-7xl mx-auto px-6 mt-16 pt-6 border-t border-[hsl(var(--border-light))] text-center text-xxs text-[hsl(var(--text-muted))] relative z-10 flex flex-col sm:flex-row justify-between items-center gap-2">
        <p>© 2026 INVENTA. Herramienta avanzada de valorización PEPS y CPP para emprendedores.</p>
        <p className="font-semibold text-slate-400">Diseñado con Next.js + Supabase + Tailwind-free Vanilla CSS.</p>
      </footer>

    </div>
  );
}
