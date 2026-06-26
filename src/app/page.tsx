'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { getInventoryService, Producto, Movimiento } from '@/services/db';
import PricingSimulator from '@/components/PricingSimulator';
import InventoryManager from '@/components/InventoryManager';
import Ledger from '@/components/Ledger';
import Auditor from '@/components/Auditor';
import { 
  TrendingUp, 
  Package, 
  Layers, 
  ShieldCheck, 
  Database, 
  CloudLightning, 
  Menu, 
  X, 
  DollarSign, 
  BarChart3, 
  Activity, 
  Inbox
} from 'lucide-react';

type Tab = 'pricing' | 'inventory' | 'ledger' | 'audit';

// Logotipo SVG 3D Minimalista e Interactivo
const Logo = () => (
  <svg width="36" height="36" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" className="app-logo-mark rounded-xl p-1">
    <path d="M16 3L4 9.5V22.5L16 29L28 22.5V9.5L16 3Z" fill="url(#logo-grad)" fillOpacity="0.85" />
    <path d="M16 3V16L28 9.5M16 16L4 9.5M16 16V29" stroke="#ffffff" strokeWidth="1.5" strokeLinejoin="round" />
    <path d="M16 9.5L22 13M16 22.5L22 19M10 13L16 16" stroke="rgba(255,255,255,0.3)" strokeWidth="1" strokeLinejoin="round" />
    <defs>
      <linearGradient id="logo-grad" x1="4" y1="3" x2="28" y2="29" gradientUnits="userSpaceOnUse">
        <stop stopColor="#00f2fe" />
        <stop offset="1" stopColor="#ab7fff" />
      </linearGradient>
    </defs>
  </svg>
);

export default function DashboardPage() {
  const [activeTab, setActiveTab] = useState<Tab>('pricing');
  const [productos, setProductos] = useState<Producto[]>([]);
  const [movimientos, setMovimientos] = useState<Movimiento[]>([]);
  const [loading, setLoading] = useState(true);
  const [dbMode, setDbMode] = useState<{ isSupabase: boolean; loaded: boolean }>({ isSupabase: false, loaded: false });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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

  // ==========================================
  // CÁLCULOS DE MÉTRICAS KPI (EN TIEMPO REAL)
  // ==========================================
  const totalProductos = productos.length;
  
  const valorTotalInventario = productos.reduce(
    (sum, p) => sum + (p.stock_total * p.costo_promedio), 
    0
  );
  
  const totalMovimientos = movimientos.length;

  // Calcular la salud (sincronización) en tiempo real
  let healthyCount = 0;
  productos.forEach(prod => {
    let sumLotes = 0;
    if (prod.metodo_costeo === 'PEPS') {
      sumLotes = movimientos
        .filter(m => m.producto_id === prod.id && m.tipo === 'ENTRADA')
        .reduce((sum, m) => sum + (m.cantidad_disponible || 0), 0);
    } else {
      const entradas = movimientos.filter(m => m.producto_id === prod.id && m.tipo === 'ENTRADA').reduce((sum, m) => sum + m.cantidad, 0);
      const salidas = movimientos.filter(m => m.producto_id === prod.id && m.tipo === 'SALIDA').reduce((sum, m) => sum + m.cantidad, 0);
      sumLotes = entradas - salidas;
    }
    if (prod.stock_total === sumLotes) healthyCount++;
  });
  const healthPercent = totalProductos > 0 ? (healthyCount / totalProductos) * 100 : 100;

  const handleTabChange = (tab: Tab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  return (
    <div className="app-container">
      
      {/* Orbes de brillo estético */}
      <div className="glow-orb glow-orb-primary"></div>
      <div className="glow-orb glow-orb-secondary"></div>

      {/* Cabecera Móvil */}
      <div className="mobile-header">
        <div className="flex items-center gap-2.5">
          <Logo />
          <span className="font-heading font-black text-lg tracking-tight">
            INVENTA<span className="text-[hsl(var(--color-primary))]">.</span>
          </span>
        </div>
        <button 
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="text-white hover:text-[hsl(var(--color-primary))] transition-colors p-2"
        >
          {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
      </div>

      {/* Sidebar Fijo (Desktop) / Colapsable (Móvil) */}
      <aside className={`sidebar-aside ${mobileMenuOpen ? 'open' : ''}`}>
        
        <div className="space-y-8">
          {/* Logo Corporativo */}
          <div className="flex items-center gap-3 px-2">
            <Logo />
            <div>
              <h1 className="font-heading font-black text-xl tracking-tight leading-none">
                INVENTA<span className="text-[hsl(var(--color-primary))]">.</span>
              </h1>
              <span className="text-[9px] text-[hsl(var(--text-muted))] uppercase font-bold tracking-wider">Control Financiero v2.0</span>
            </div>
          </div>

          {/* Menú de Navegación */}
          <nav className="nav-menu-list">
            <div className="nav-menu-item">
              <button
                onClick={() => handleTabChange('pricing')}
                className={`nav-link-btn ${activeTab === 'pricing' ? 'active' : ''}`}
              >
                <TrendingUp size={18} />
                <span>Simulador de Precios</span>
              </button>
            </div>
            
            <div className="nav-menu-item">
              <button
                onClick={() => handleTabChange('inventory')}
                className={`nav-link-btn ${activeTab === 'inventory' ? 'active' : ''}`}
              >
                <Package size={18} />
                <span>Inventario & Stock</span>
              </button>
            </div>
            
            <div className="nav-menu-item">
              <button
                onClick={() => handleTabChange('ledger')}
                className={`nav-link-btn ${activeTab === 'ledger' ? 'active' : ''}`}
              >
                <Layers size={18} />
                <span>Libro Diario (Ledger)</span>
              </button>
            </div>
            
            <div className="nav-menu-item">
              <button
                onClick={() => handleTabChange('audit')}
                className={`nav-link-btn ${activeTab === 'audit' ? 'active' : ''}`}
              >
                <ShieldCheck size={18} />
                <span>Auditoría de Doble Vía</span>
              </button>
            </div>
          </nav>
        </div>

        {/* Estatus del Backend & Información del Usuario */}
        <div className="space-y-4 pt-4 border-t border-slate-800">
          {dbMode.loaded && (
            <div className="px-2">
              {dbMode.isSupabase ? (
                <div className="flex items-center gap-2 bg-cyan-950 bg-opacity-30 border border-cyan-900 border-opacity-50 px-3 py-2 rounded-xl text-xxs font-bold text-cyan-400">
                  <CloudLightning className="text-cyan-400" size={14} />
                  <span>Cloud: Supabase Activo</span>
                </div>
              ) : (
                <div className="flex items-center gap-2 bg-amber-950 bg-opacity-30 border border-amber-900 border-opacity-50 px-3 py-2 rounded-xl text-xxs font-bold text-amber-400">
                  <Database className="text-amber-400" size={14} />
                  <span>Modo Local: Almacenado local</span>
                </div>
              )}
            </div>
          )}
          
          <div className="flex items-center gap-3 bg-slate-900 bg-opacity-40 p-2.5 rounded-xl border border-slate-800 border-opacity-60">
            <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-cyan-500 to-indigo-500 flex items-center justify-center font-bold text-xs text-slate-950">
              EA
            </div>
            <div className="text-left">
              <p className="text-xs font-bold text-white">Emprendedor Activo</p>
              <p className="text-[10px] text-[hsl(var(--text-muted))]">Demo Business</p>
            </div>
          </div>
        </div>

      </aside>

      {/* Área de Contenido Principal */}
      <main className="main-content-layout">
        
        {/* Panel Superior de Estadísticas Globales (KPIs) */}
        <div className="kpi-grid">
          
          {/* KPI 1: Valor Inventario */}
          <div className="kpi-card">
            <div className="kpi-icon-wrapper text-emerald-400">
              <DollarSign size={20} />
            </div>
            <div>
              <span className="text-[10px] text-[hsl(var(--text-muted))] font-bold uppercase tracking-wider block">Capital en Stock</span>
              <span className="text-lg font-black text-white">${valorTotalInventario.toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </div>
          </div>

          {/* KPI 2: Cantidad Productos */}
          <div className="kpi-card">
            <div className="kpi-icon-wrapper text-[hsl(var(--color-primary))]">
              <Inbox size={20} />
            </div>
            <div>
              <span className="text-[10px] text-[hsl(var(--text-muted))] font-bold uppercase tracking-wider block">Catálogo Único</span>
              <span className="text-lg font-black text-white">{totalProductos} productos</span>
            </div>
          </div>

          {/* KPI 3: Total Movimientos */}
          <div className="kpi-card">
            <div className="kpi-icon-wrapper text-[hsl(var(--color-secondary))]">
              <BarChart3 size={20} />
            </div>
            <div>
              <span className="text-[10px] text-[hsl(var(--text-muted))] font-bold uppercase tracking-wider block">Transacciones</span>
              <span className="text-lg font-black text-white">{totalMovimientos} log(s)</span>
            </div>
          </div>

          {/* KPI 4: Salud DB */}
          <div className="kpi-card">
            <div className="kpi-icon-wrapper text-amber-400">
              <Activity size={20} />
            </div>
            <div>
              <span className="text-[10px] text-[hsl(var(--text-muted))] font-bold uppercase tracking-wider block">Sincronización</span>
              <span className="text-lg font-black text-white">{healthPercent.toFixed(0)}% OK</span>
            </div>
          </div>

        </div>

        {/* Panel Activo */}
        <div className="relative">
          {loading && productos.length === 0 ? (
            <div className="glass-card py-24 text-center flex flex-col items-center justify-center">
              <div className="relative flex items-center justify-center mb-4">
                <div className="absolute w-12 h-12 border-4 border-[hsl(var(--color-primary))] border-t-transparent rounded-full animate-spin"></div>
                <Package className="text-slate-500 animate-pulse" size={24} />
              </div>
              <p className="text-sm text-[hsl(var(--text-secondary))] font-medium">Sincronizando con base de datos...</p>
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

    </div>
  );
}
