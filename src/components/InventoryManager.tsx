'use client';

import React, { useState } from 'react';
import { IInventoryService, Producto } from '@/services/db';
import ProductLogo from './ProductLogo';
import { Plus, Minus, Package, AlertTriangle, CheckCircle, RefreshCw, Link } from 'lucide-react';

interface InventoryManagerProps {
  service: IInventoryService;
  productos: Producto[];
  refreshData: () => void;
}

export default function InventoryManager({ service, productos, refreshData }: InventoryManagerProps) {
  // Modal de Nuevo Producto
  const [showAddModal, setShowAddModal] = useState(false);
  const [nombre, setNombre] = useState('');
  const [sku, setSku] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [metodoCosteo, setMetodoCosteo] = useState<'CPP' | 'PEPS'>('PEPS');
  const [margenDeseado, setMargenDeseado] = useState('30');
  
  // Logos / Presets
  const [logoType, setLogoType] = useState<'preset' | 'custom'>('preset');
  const [logoPreset, setLogoPreset] = useState('general');
  const [logoCustomUrl, setLogoCustomUrl] = useState('');
  
  const [errorMsg, setErrorMsg] = useState('');

  // Modales de Entrada/Salida
  const [activeProduct, setActiveProduct] = useState<Producto | null>(null);
  const [transType, setTransType] = useState<'ENTRADA' | 'SALIDA' | null>(null);
  const [cantidad, setCantidad] = useState('');
  const [costoUnitario, setCostoUnitario] = useState('');
  const [actionError, setActionError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [loading, setLoading] = useState(false);

  // Crear Producto
  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    // Determinar la url final del logo
    const finalLogoUrl = logoType === 'preset' 
      ? `preset:${logoPreset}` 
      : logoCustomUrl || 'preset:general';

    try {
      await service.crearProducto({
        nombre,
        sku,
        descripcion,
        metodo_costeo: metodoCosteo,
        margen_deseado: parseFloat(margenDeseado) || 30,
        logo_url: finalLogoUrl,
      });
      
      // Reset
      setNombre('');
      setSku('');
      setDescripcion('');
      setMetodoCosteo('PEPS');
      setMargenDeseado('30');
      setLogoType('preset');
      setLogoPreset('general');
      setLogoCustomUrl('');
      setShowAddModal(false);
      refreshData();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error al crear producto';
      setErrorMsg(message);
    }
  };

  // Abrir modal de transacción (Entrada o Salida)
  const openTransactionModal = (product: Producto, type: 'ENTRADA' | 'SALIDA') => {
    setActiveProduct(product);
    setTransType(type);
    setCantidad('');
    setCostoUnitario('');
    setActionError('');
    setSuccessMsg('');
  };

  // Guardar Transacción
  const handleSaveTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProduct || !transType || !cantidad) return;
    
    setActionError('');
    setSuccessMsg('');
    setLoading(true);

    const qty = parseInt(cantidad);
    const price = parseFloat(costoUnitario);

    if (isNaN(qty) || qty <= 0) {
      setActionError('La cantidad debe ser un número entero mayor a 0');
      setLoading(false);
      return;
    }

    try {
      if (transType === 'ENTRADA') {
        if (isNaN(price) || price <= 0) {
          setActionError('El costo unitario debe ser mayor a 0');
          setLoading(false);
          return;
        }
        await service.registrarEntrada(activeProduct.id, qty, price);
        setSuccessMsg(`Entrada registrada con éxito para ${qty} unidades.`);
      } else {
        const costVenta = await service.registrarSalida(activeProduct.id, qty);
        setSuccessMsg(`Salida registrada con éxito. Costo de ventas: $${costVenta.toFixed(2)}`);
      }
      
      // Esperar un momento y refrescar
      setTimeout(() => {
        setActiveProduct(null);
        setTransType(null);
        refreshData();
      }, 1500);

    } catch (err) {
      const message = err instanceof Error ? err.message : 'Ocurrió un error al procesar el movimiento';
      setActionError(message);
    } finally {
      setLoading(false);
    }
  };

  // Eliminar Producto
  const handleDeleteProduct = async (id: string) => {
    if (confirm('¿Estás seguro de eliminar este producto? Esto borrará también todo su historial de movimientos.')) {
      try {
        await service.eliminarProducto(id);
        refreshData();
      } catch (err) {
        console.error(err);
      }
    }
  };

  // Alerta de stock bajo (< 5 unidades)
  const productosBajoStock = productos.filter(p => p.stock_total <= 5);

  return (
    <div className="animate-fade-in space-y-6">
      
      {/* Alertas de Stock Bajo */}
      {productosBajoStock.length > 0 && (
        <div className="glass-card bg-opacity-70 border-amber-500 border-opacity-30 p-4 rounded-xl flex items-start gap-3">
          <AlertTriangle className="text-amber-500 flex-shrink-0 mt-0.5" size={20} />
          <div>
            <h4 className="text-sm font-bold text-amber-400">Alerta de Stock Bajo ({productosBajoStock.length} productos)</h4>
            <p className="text-xs text-[hsl(var(--text-secondary))] mt-0.5">
              Los siguientes SKUs tienen 5 o menos unidades disponibles: {' '}
              {productosBajoStock.map((p, idx) => (
                <span key={p.id} className="font-semibold text-slate-100">
                  {p.sku} ({p.stock_total} uds){idx < productosBajoStock.length - 1 ? ', ' : ''}
                </span>
              ))}
            </p>
          </div>
        </div>
      )}

      {/* Cabecera */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-3xl font-extrabold tracking-tight">
            Control de <span className="gradient-text">Inventario</span>
          </h2>
          <p className="text-sm text-[hsl(var(--text-secondary))] mt-1">
            Da de alta productos, elige tu método de valuación de inventario y registra movimientos.
          </p>
        </div>

        <button 
          onClick={() => setShowAddModal(true)}
          className="btn btn-primary"
        >
          <Plus size={18} /> Nuevo Producto
        </button>
      </div>

      {/* Modal Agregar Producto */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-65 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="glass-card w-full max-w-md animate-fade-in space-y-4 my-8">
            <h3 className="text-xl font-bold">Registrar Nuevo Producto</h3>
            
            {errorMsg && (
              <div className="bg-red-950 bg-opacity-50 border border-red-500 p-2.5 rounded-lg text-xs text-red-300">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleCreateProduct} className="space-y-4 text-xs sm:text-sm">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-[hsl(var(--text-secondary))] font-bold block mb-1">SKU / Identificador Único</label>
                  <input 
                    type="text" 
                    placeholder="Ej. PROD-001" 
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    className="glass-input text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="text-xs text-[hsl(var(--text-secondary))] font-bold block mb-1">Nombre del Producto</label>
                  <input 
                    type="text" 
                    placeholder="Ej. Camiseta Algodón" 
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    className="glass-input text-sm"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="text-xs text-[hsl(var(--text-secondary))] font-bold block mb-1">Descripción (Opcional)</label>
                <textarea 
                  placeholder="Ej. Talla M, color azul marino..." 
                  value={descripcion}
                  onChange={(e) => setDescripcion(e.target.value)}
                  className="glass-input text-sm h-12 resize-none"
                />
              </div>

              {/* Selector de Logotipo / Preset */}
              <div className="bg-slate-900 bg-opacity-40 p-3 rounded-xl border border-slate-800 space-y-3">
                <div className="flex justify-between items-center">
                  <label className="text-xs text-[hsl(var(--text-secondary))] font-bold">Logotipo del Producto</label>
                  <div className="flex gap-2 bg-slate-950 p-0.5 rounded-lg border border-slate-800">
                    <button
                      type="button"
                      onClick={() => setLogoType('preset')}
                      className={`px-2 py-1 rounded-md text-[10px] font-bold transition-all ${
                        logoType === 'preset' ? 'bg-indigo-950 text-indigo-300' : 'text-slate-500'
                      }`}
                    >
                      Presets
                    </button>
                    <button
                      type="button"
                      onClick={() => setLogoType('custom')}
                      className={`px-2 py-1 rounded-md text-[10px] font-bold transition-all ${
                        logoType === 'custom' ? 'bg-indigo-950 text-indigo-300' : 'text-slate-500'
                      }`}
                    >
                      URL Web
                    </button>
                  </div>
                </div>

                {logoType === 'preset' ? (
                  <div>
                    <select
                      value={logoPreset}
                      onChange={(e) => setLogoPreset(e.target.value)}
                      className="glass-input glass-select text-xs"
                    >
                      <option value="general" className="bg-[rgba(9,13,22,0.95)]">Icono General (Caja)</option>
                      <option value="tech" className="bg-[rgba(9,13,22,0.95)]">Tecnología / Hardware</option>
                      <option value="clothing" className="bg-[rgba(9,13,22,0.95)]">Ropa / Moda</option>
                      <option value="food" className="bg-[rgba(9,13,22,0.95)]">Alimentos / Restaurante</option>
                      <option value="home" className="bg-[rgba(9,13,22,0.95)]">Hogar / Decoración</option>
                    </select>
                  </div>
                ) : (
                  <div className="relative">
                    <Link className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={12} />
                    <input 
                      type="url" 
                      placeholder="https://ejemplo.com/imagen.jpg" 
                      value={logoCustomUrl}
                      onChange={(e) => setLogoCustomUrl(e.target.value)}
                      className="glass-input text-xs pl-8"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-[hsl(var(--text-secondary))] font-bold block mb-1">Método de Costeo</label>
                  <select 
                    value={metodoCosteo}
                    onChange={(e) => setMetodoCosteo(e.target.value as 'CPP' | 'PEPS')}
                    className="glass-input glass-select text-sm"
                  >
                    <option value="PEPS" className="bg-[rgba(9,13,22,0.95)]">PEPS (FIFO)</option>
                    <option value="CPP" className="bg-[rgba(9,13,22,0.95)]">CPP (Promedio)</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs text-[hsl(var(--text-secondary))] font-bold block mb-1">Margen Objetivo (%)</label>
                  <input 
                    type="number" 
                    min="1" 
                    max="99" 
                    placeholder="30" 
                    value={margenDeseado}
                    onChange={(e) => setMargenDeseado(e.target.value)}
                    className="glass-input text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button 
                  type="button" 
                  onClick={() => setShowAddModal(false)}
                  className="btn btn-secondary text-sm"
                >
                  Cancelar
                </button>
                <button 
                  type="submit" 
                  className="btn btn-primary text-sm"
                >
                  Crear Producto
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Movimiento (Entrada o Salida) */}
      {activeProduct && transType && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-65 backdrop-blur-sm p-4">
          <div className="glass-card w-full max-w-md animate-fade-in space-y-4">
            <div className="flex items-center gap-2">
              {transType === 'ENTRADA' ? (
                <span className="badge badge-entrada">ENTRADA</span>
              ) : (
                <span className="badge badge-salida">SALIDA</span>
              )}
              <h3 className="text-lg font-bold">Registrar Movimiento</h3>
            </div>
            
            <div className="flex items-center gap-3 bg-slate-900 bg-opacity-40 p-2.5 rounded-lg border border-slate-800">
              <ProductLogo logoUrl={activeProduct.logo_url} size={18} />
              <div className="text-left">
                <p className="text-xs font-bold text-white">{activeProduct.nombre} ({activeProduct.sku})</p>
                <p className="text-[10px] text-[hsl(var(--text-muted))]">Método: {activeProduct.metodo_costeo} | Stock: {activeProduct.stock_total} uds</p>
              </div>
            </div>

            {actionError && (
              <div className="bg-red-950 bg-opacity-50 border border-red-500 p-2.5 rounded-lg text-xs text-red-300">
                {actionError}
              </div>
            )}

            {successMsg && (
              <div className="bg-emerald-950 bg-opacity-50 border border-emerald-500 p-2.5 rounded-lg text-xs text-emerald-300 flex items-center gap-1.5 animate-pulse">
                <CheckCircle size={14} />
                {successMsg}
              </div>
            )}

            {!successMsg && (
              <form onSubmit={handleSaveTransaction} className="space-y-4">
                <div>
                  <label className="text-xs text-[hsl(var(--text-secondary))] font-bold block mb-1">Cantidad de unidades</label>
                  <input 
                    type="number" 
                    min="1" 
                    placeholder="Cantidad" 
                    value={cantidad}
                    onChange={(e) => setCantidad(e.target.value)}
                    className="glass-input text-sm"
                    required
                    disabled={loading}
                  />
                </div>

                {transType === 'ENTRADA' && (
                  <div>
                    <label className="text-xs text-[hsl(var(--text-secondary))] font-bold block mb-1">Costo Unitario de Adquisición ($)</label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-xs">$</span>
                      <input 
                        type="number" 
                        step="0.01" 
                        min="0.01"
                        placeholder="0.00" 
                        value={costoUnitario}
                        onChange={(e) => setCostoUnitario(e.target.value)}
                        className="glass-input text-sm pl-6"
                        required
                        disabled={loading}
                      />
                    </div>
                  </div>
                )}

                {transType === 'SALIDA' && (
                  <div className="bg-slate-900 bg-opacity-40 p-3 rounded-lg border border-slate-800 text-xxs text-[hsl(var(--text-secondary))]">
                    {activeProduct.metodo_costeo === 'CPP' ? (
                      <p>
                        * Esta salida se valorizará al Costo Promedio Ponderado actual del producto: 
                        <strong className="text-white"> ${activeProduct.costo_promedio.toFixed(2)}</strong>.
                      </p>
                    ) : (
                      <p>
                        * Esta salida consumirá los lotes de entrada más antiguos disponibles (PEPS/FIFO). 
                        El costo de ventas se calculará en base al precio original de compra de esos lotes.
                      </p>
                    )}
                  </div>
                )}

                <div className="flex justify-end gap-3 pt-2">
                  <button 
                    type="button" 
                    onClick={() => { setActiveProduct(null); setTransType(null); }}
                    className="btn btn-secondary text-sm"
                    disabled={loading}
                  >
                    Cancelar
                  </button>
                  <button 
                    type="submit" 
                    className="btn btn-primary text-sm min-w-[100px]"
                    disabled={loading}
                  >
                    {loading ? (
                      <RefreshCw className="animate-spin" size={14} />
                    ) : (
                      transType === 'ENTRADA' ? 'Registrar Compra' : 'Registrar Venta'
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Grid de Productos */}
      {productos.length === 0 ? (
        <div className="glass-card py-12 text-center">
          <Package className="mx-auto text-[hsl(var(--text-muted))] mb-3" size={40} />
          <p className="text-sm text-[hsl(var(--text-secondary))]">No tienes productos registrados en tu inventario.</p>
          <button 
            onClick={() => setShowAddModal(true)} 
            className="btn btn-secondary text-xs mt-4"
          >
            Agregar tu primer producto
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {productos.map(p => (
            <div 
              key={p.id} 
              className={`glass-card flex flex-col justify-between ${
                p.metodo_costeo === 'PEPS' ? 'glass-card-violet' : ''
              }`}
            >
              <div>
                {/* Cabecera Tarjeta con Logo de Producto */}
                <div className="flex justify-between items-start gap-3">
                  <div className="flex gap-3 items-center">
                    <ProductLogo logoUrl={p.logo_url} size={22} />
                    <div>
                      <span className="text-[9px] tracking-wider uppercase bg-slate-900 border border-slate-800 text-slate-400 px-1.5 py-0.5 rounded font-mono">
                        {p.sku}
                      </span>
                      <h3 className="text-sm font-bold text-white mt-1 leading-snug">{p.nombre}</h3>
                    </div>
                  </div>

                  {p.metodo_costeo === 'CPP' ? (
                    <span className="badge badge-cpp">CPP</span>
                  ) : (
                    <span className="badge badge-peps">PEPS</span>
                  )}
                </div>

                <p className="text-xxs text-[hsl(var(--text-muted))] mt-3 h-8 overflow-hidden text-ellipsis line-clamp-2">
                  {p.descripcion || 'Sin descripción adicional en la ficha.'}
                </p>

                {/* Métricas de Stock e Inventario */}
                <div className="grid grid-cols-2 gap-2 my-4 bg-slate-950 bg-opacity-30 p-2.5 rounded-lg border border-slate-900">
                  <div>
                    <span className="text-[10px] text-[hsl(var(--text-muted))] font-semibold block uppercase">Stock Disponible</span>
                    <span className={`text-base font-black ${p.stock_total <= 5 ? 'text-amber-400' : 'text-white'}`}>
                      {p.stock_total} <span className="text-[10px] font-normal text-[hsl(var(--text-secondary))]">uds</span>
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-[hsl(var(--text-muted))] font-semibold block uppercase">
                      {p.metodo_costeo === 'CPP' ? 'Costo Promedio' : 'Costo Referencial'}
                    </span>
                    <span className="text-base font-black text-[hsl(var(--color-primary))]">
                      ${p.costo_promedio.toFixed(2)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Botones de Acciones */}
              <div className="space-y-3 pt-2">
                <div className="flex gap-2">
                  <button 
                    onClick={() => openTransactionModal(p, 'ENTRADA')}
                    className="btn btn-success flex-1 text-xs py-2.5 flex items-center justify-center gap-1.5"
                  >
                    <Plus size={14} /> Entrada
                  </button>
                  <button 
                    onClick={() => openTransactionModal(p, 'SALIDA')}
                    className="btn btn-danger flex-1 text-xs py-2.5 flex items-center justify-center gap-1.5"
                    disabled={p.stock_total <= 0}
                  >
                    <Minus size={14} /> Salida
                  </button>
                </div>

                <div className="flex justify-between items-center border-t border-slate-800 border-opacity-60 pt-2.5 text-xxs text-[hsl(var(--text-muted))]">
                  <span>Margen: <strong>{p.margen_deseado}%</strong></span>
                  <button 
                    onClick={() => handleDeleteProduct(p.id)}
                    className="text-red-400 hover:text-red-300 transition-colors"
                  >
                    Eliminar
                  </button>
                </div>
              </div>

            </div>
          ))}
        </div>
      )}

    </div>
  );
}
