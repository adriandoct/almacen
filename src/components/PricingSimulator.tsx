'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { IInventoryService, Producto, CostoFijo, CostoVariable } from '@/services/db';
import ProductLogo from './ProductLogo';
import { Plus, Trash2, DollarSign, Percent, TrendingUp, Info, HelpCircle, Package } from 'lucide-react';

interface PricingSimulatorProps {
  service: IInventoryService;
  productos: Producto[];
  refreshData: () => void;
}

export default function PricingSimulator({ service, productos, refreshData }: PricingSimulatorProps) {
  const [costosFijos, setCostosFijos] = useState<CostoFijo[]>([]);
  const [nuevoCostoFijoNombre, setNuevoCostoFijoNombre] = useState('');
  const [nuevoCostoFijoMonto, setNuevoCostoFijoMonto] = useState('');

  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [costosVariables, setCostosVariables] = useState<CostoVariable[]>([]);
  const [nuevoVariableNombre, setNuevoVariableNombre] = useState('');
  const [nuevoVariableMonto, setNuevoVariableMonto] = useState('');
  const [nuevoVariableTipo, setNuevoVariableTipo] = useState<'FIJO' | 'PORCENTAJE'>('FIJO');

  const [volumenVentas, setVolumenVentas] = useState<number>(100);
  const [margenObjetivo, setMargenObjetivo] = useState<number>(30); // 30% por defecto

  const [formulasOpen, setFormulasOpen] = useState(false);

  // Cargar Costos Fijos
  const loadCostosFijos = useCallback(async () => {
    try {
      const data = await service.obtenerCostosFijos();
      setCostosFijos(data);
    } catch (e) {
      console.error(e);
    }
  }, [service]);

  // Cargar Costos Variables para el Producto seleccionado
  const loadCostosVariables = useCallback(async (productId: string) => {
    if (!productId) return;
    try {
      const data = await service.obtenerCostosVariables(productId);
      setCostosVariables(data);
    } catch (e) {
      console.error(e);
    }
  }, [service]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadCostosFijos();
      if (productos.length > 0 && !selectedProductId) {
        setSelectedProductId(productos[0].id);
        setMargenObjetivo(productos[0].margen_deseado || 30);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [productos, selectedProductId, loadCostosFijos]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (selectedProductId) {
        loadCostosVariables(selectedProductId);
        const prod = productos.find(p => p.id === selectedProductId);
        if (prod) {
          setMargenObjetivo(prod.margen_deseado || 30);
        }
      } else {
        setCostosVariables([]);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [selectedProductId, productos, loadCostosVariables]);

  // Agregar Costo Fijo
  const handleAddCostoFijo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nuevoCostoFijoNombre || !nuevoCostoFijoMonto) return;
    try {
      await service.crearCostoFijo(nuevoCostoFijoNombre, parseFloat(nuevoCostoFijoMonto));
      setNuevoCostoFijoNombre('');
      setNuevoCostoFijoMonto('');
      loadCostosFijos();
    } catch (err) {
      console.error(err);
    }
  };

  // Eliminar Costo Fijo
  const handleDeleteCostoFijo = async (id: string) => {
    try {
      await service.eliminarCostoFijo(id);
      loadCostosFijos();
    } catch (err) {
      console.error(err);
    }
  };

  // Agregar Costo Variable
  const handleAddCostoVariable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProductId || !nuevoVariableNombre || !nuevoVariableMonto) return;
    try {
      await service.crearCostoVariable({
        producto_id: selectedProductId,
        nombre: nuevoVariableNombre,
        tipo_calculo: nuevoVariableTipo,
        valor: parseFloat(nuevoVariableMonto),
      });
      setNuevoVariableNombre('');
      setNuevoVariableMonto('');
      loadCostosVariables(selectedProductId);
    } catch (err) {
      console.error(err);
    }
  };

  // Eliminar Costo Variable
  const handleDeleteCostoVariable = async (id: string) => {
    try {
      await service.eliminarCostoVariable(id);
      loadCostosVariables(selectedProductId);
    } catch (err) {
      console.error(err);
    }
  };

  // Guardar cambio de margen del producto
  const handleSaveMargen = async (val: number) => {
    setMargenObjetivo(val);
    if (selectedProductId) {
      try {
        await service.actualizarProducto(selectedProductId, { margen_deseado: val });
        refreshData();
      } catch (e) {
        console.error(e);
      }
    }
  };

  // ==========================================
  // CÁLCULOS MATEMÁTICOS DE PRECIOS
  // ==========================================
  const totalCostosFijosMensuales = costosFijos.reduce((sum, c) => sum + c.monto, 0);
  const costoFijoUnitario = volumenVentas > 0 ? totalCostosFijosMensuales / volumenVentas : 0;

  const activeProduct = productos.find(p => p.id === selectedProductId);
  
  // Costo de Adquisición/Producción
  const costoAdquisicion = activeProduct 
    ? activeProduct.metodo_costeo === 'CPP'
      ? activeProduct.costo_promedio
      : activeProduct.costo_promedio || 0 // Si no hay lotes, fallback a costo_promedio
    : 0;

  // Costos Variables
  const variablesFijos = costosVariables
    .filter(v => v.tipo_calculo === 'FIJO')
    .reduce((sum, v) => sum + v.valor, 0);

  const variablesPorcentaje = costosVariables
    .filter(v => v.tipo_calculo === 'PORCENTAJE')
    .reduce((sum, v) => sum + v.valor, 0); // porcentaje total (ej: 5 para 5%)

  // Total costo unitario base (Adquisición + Fijo Asignado + Variables Fijos)
  const costoUnitarioBase = costoAdquisicion + costoFijoUnitario + variablesFijos;

  // Precio Sugerido (Fórmula Margen sobre Precio):
  // Precio = (Costo Unitario Base) / (1 - (Margen Deseado% + Variables%))
  const denominador = 1 - ((margenObjetivo + variablesPorcentaje) / 100);
  const precioSugerido = denominador > 0 ? costoUnitarioBase / denominador : 0;

  // Utilidad por unidad
  const utilidadPorUnidad = precioSugerido > 0 
    ? (precioSugerido * (margenObjetivo / 100))
    : 0;

  const costoVariableUnitarioTotal = variablesFijos + (precioSugerido * (variablesPorcentaje / 100));
  
  // Punto de Equilibrio (Break-even Point)
  // Q = Costos Fijos Totales / (Precio Venta - Costo Variable Unitario - Costo Adquisición)
  const margenContribucionUnitario = precioSugerido - costoVariableUnitarioTotal - costoAdquisicion;
  const puntoEquilibrioUnidades = margenContribucionUnitario > 0 
    ? Math.ceil(totalCostosFijosMensuales / margenContribucionUnitario)
    : 0;

  const puntoEquilibrioDinero = puntoEquilibrioUnidades * precioSugerido;

  // Datos para renderizar gráfico SVG de Punto de Equilibrio
  const getChartData = () => {
    if (precioSugerido <= 0) return null;
    const maxQty = Math.max(volumenVentas * 1.5, puntoEquilibrioUnidades * 1.5, 10);
    
    // Generar 5 puntos de referencia
    const steps = 5;
    const points = [];
    for (let i = 0; i <= steps; i++) {
      const q = Math.round((maxQty / steps) * i);
      const costosFijosT = totalCostosFijosMensuales;
      const costosVariablesT = q * (costoAdquisicion + variablesFijos + (precioSugerido * (variablesPorcentaje / 100)));
      const costosTotales = costosFijosT + costosVariablesT;
      const ingresos = q * precioSugerido;
      points.push({ q, costosTotales, ingresos });
    }
    return { points, maxQty };
  };

  const chartData = getChartData();

  return (
    <div className="animate-fade-in space-y-6">
      
      {/* Glows de Fondo */}
      <div className="glow-orb glow-orb-primary"></div>
      <div className="glow-orb glow-orb-secondary" style={{ top: '60%' }}></div>

      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-extrabold tracking-tight">
            Simulador de Precios <span className="gradient-text">Financieros</span>
          </h2>
          <p className="text-sm text-[hsl(var(--text-secondary))] mt-1">
            Calcula precios óptimos, analiza márgenes reales y visualiza tu punto de equilibrio.
          </p>
        </div>

        <button 
          onClick={() => setFormulasOpen(!formulasOpen)}
          className="btn btn-secondary text-xs py-2 px-3 flex items-center gap-1"
        >
          <Info size={14} />
          {formulasOpen ? 'Ocultar Fórmulas' : 'Ver Fórmulas Utilizadas'}
        </button>
      </div>

      {formulasOpen && (
        <div className="glass-card bg-opacity-70 border-[hsl(var(--color-secondary))] border-opacity-30 p-5 rounded-xl animate-fade-in">
          <h4 className="text-md font-bold mb-3 text-[hsl(var(--color-secondary))] flex items-center gap-2">
            <HelpCircle size={18} /> Metodología y Fórmulas Financieras
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm text-[hsl(var(--text-secondary))]">
            <div className="space-y-2">
              <p>
                <strong>1. Precio de Venta (Margen de Utilidad sobre Precio):</strong><br />
                A diferencia del markup (margen sobre el costo), el margen sobre el precio define qué porcentaje del precio final es utilidad neta.
              </p>
              <div className="bg-slate-900 bg-opacity-40 p-3 rounded-lg border border-slate-800 font-mono text-center text-xs text-[hsl(var(--color-primary))]">
                Precio = (Costo Base + CF Asignado + CV Fijo) / (1 - (Margen% + CV%)/100)
              </div>
            </div>
            <div className="space-y-2">
              <p>
                <strong>2. Punto de Equilibrio (Break-Even):</strong><br />
                Representa el volumen mínimo de ventas mensuales necesarias para cubrir la totalidad de tus costos (tanto fijos como variables).
              </p>
              <div className="bg-slate-900 bg-opacity-40 p-3 rounded-lg border border-slate-800 font-mono text-center text-xs text-[hsl(var(--color-secondary))]">
                Unidades = Costos Fijos Mensuales / (Precio - Costo Variable Unitario)
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Grid Principal */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

        {/* Sección Izquierda: Entradas de Costos */}
        <div className="lg:col-span-5 space-y-6">
          
          {/* Costos Fijos */}
          <div className="glass-card">
            <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
              <TrendingUp className="text-[hsl(var(--color-secondary))]" size={20} />
              Costos Fijos Mensuales
            </h3>
            
            <form onSubmit={handleAddCostoFijo} className="flex gap-2 mb-4">
              <input 
                type="text" 
                placeholder="Ej. Alquiler, Salarios"
                value={nuevoCostoFijoNombre}
                onChange={(e) => setNuevoCostoFijoNombre(e.target.value)}
                className="glass-input text-sm flex-1"
                required
              />
              <div className="relative w-28">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-xs">$</span>
                <input 
                  type="number" 
                  step="0.01"
                  placeholder="Monto"
                  value={nuevoCostoFijoMonto}
                  onChange={(e) => setNuevoCostoFijoMonto(e.target.value)}
                  className="glass-input text-sm pl-6"
                  required
                />
              </div>
              <button type="submit" className="btn btn-primary p-3">
                <Plus size={16} />
              </button>
            </form>

            <div className="max-height-[200px] overflow-y-auto space-y-2 pr-1">
              {costosFijos.length === 0 ? (
                <p className="text-xs text-[hsl(var(--text-muted))] text-center py-4">No hay costos fijos registrados. Agrega uno arriba.</p>
              ) : (
                costosFijos.map(c => (
                  <div key={c.id} className="flex justify-between items-center bg-slate-900 bg-opacity-40 p-2.5 rounded-lg border border-slate-800">
                    <div>
                      <p className="text-sm font-medium">{c.nombre}</p>
                      <p className="text-xxs text-[hsl(var(--text-muted))]">Fecha: {new Date(c.created_at).toLocaleDateString()}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-semibold">${c.monto.toFixed(2)}</span>
                      <button 
                        onClick={() => handleDeleteCostoFijo(c.id)}
                        className="text-red-400 hover:text-red-300 transition-colors p-1"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="border-t border-slate-800 mt-4 pt-3 flex justify-between text-sm font-bold">
              <span>Total Fijos Mensuales:</span>
              <span className="text-[hsl(var(--color-secondary))]">${totalCostosFijosMensuales.toFixed(2)}</span>
            </div>
          </div>

          {/* Configuración de Producto Seleccionado y Costos Variables */}
          <div className="glass-card">
            <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
              <Package className="text-[hsl(var(--color-primary))]" size={20} />
              Costos Variables del Producto
            </h3>

            {productos.length === 0 ? (
              <div className="text-center py-6">
                <p className="text-sm text-[hsl(var(--text-muted))]">Crea un producto en la pestaña de inventario para comenzar a simular.</p>
              </div>
            ) : (
              <div className="space-y-4">
                
                {/* Selector de Producto con Logo */}
                <div>
                  <label className="text-xs text-[hsl(var(--text-secondary))] font-semibold block mb-1.5">Seleccionar Producto</label>
                  <div className="flex items-center gap-3">
                    <ProductLogo logoUrl={activeProduct?.logo_url} size={20} />
                    <div className="flex-1">
                      <select 
                        value={selectedProductId}
                        onChange={(e) => setSelectedProductId(e.target.value)}
                        className="glass-input glass-select text-sm font-medium"
                      >
                        {productos.map(p => (
                          <option key={p.id} value={p.id} className="bg-[rgba(9,13,22,0.95)]">
                            {p.nombre} ({p.sku}) - {p.metodo_costeo}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                {/* Formulario Agregar Costo Variable */}
                <form onSubmit={handleAddCostoVariable} className="space-y-2 bg-slate-900 bg-opacity-35 p-3 rounded-lg border border-slate-800">
                  <p className="text-xxs font-bold text-[hsl(var(--color-primary))] tracking-wider uppercase mb-1">Agregar Costo Variable</p>
                  
                  <div className="flex gap-2">
                    <input 
                      type="text" 
                      placeholder="Ej. Empaque, Envío, Comisión"
                      value={nuevoVariableNombre}
                      onChange={(e) => setNuevoVariableNombre(e.target.value)}
                      className="glass-input text-xs flex-1"
                      required
                    />
                    
                    <select
                      value={nuevoVariableTipo}
                      onChange={(e) => setNuevoVariableTipo(e.target.value as 'FIJO' | 'PORCENTAJE')}
                      className="glass-input text-xs w-24 px-2"
                    >
                      <option value="FIJO" className="bg-[rgba(9,13,22,0.95)]">$ Fijo</option>
                      <option value="PORCENTAJE" className="bg-[rgba(9,13,22,0.95)]">% Precio</option>
                    </select>
                  </div>

                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-xs">
                        {nuevoVariableTipo === 'FIJO' ? '$' : '%'}
                      </span>
                      <input 
                        type="number" 
                        step="0.01"
                        placeholder={nuevoVariableTipo === 'FIJO' ? 'Monto' : 'Porcentaje'}
                        value={nuevoVariableMonto}
                        onChange={(e) => setNuevoVariableMonto(e.target.value)}
                        className="glass-input text-xs pl-6"
                        required
                      />
                    </div>
                    <button type="submit" className="btn btn-primary text-xs py-2 px-4 flex items-center gap-1">
                      <Plus size={12} /> Agregar
                    </button>
                  </div>
                </form>

                {/* Lista de Costos Variables */}
                <div className="max-height-[180px] overflow-y-auto space-y-1.5">
                  {costosVariables.length === 0 ? (
                    <p className="text-xs text-[hsl(var(--text-muted))] text-center py-4">No hay costos variables registrados para este producto.</p>
                  ) : (
                    costosVariables.map(v => (
                      <div key={v.id} className="flex justify-between items-center bg-slate-900 bg-opacity-20 p-2 rounded-md border border-slate-800">
                        <div className="text-xs">
                          <p className="font-semibold">{v.nombre}</p>
                          <p className="text-[10px] text-[hsl(var(--text-muted))]">
                            {v.tipo_calculo === 'FIJO' ? 'Monto fijo por unidad' : 'Porcentaje del precio final'}
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-xs font-bold text-[hsl(var(--color-primary))]">
                            {v.tipo_calculo === 'FIJO' ? `$${v.valor.toFixed(2)}` : `${v.valor.toFixed(1)}%`}
                          </span>
                          <button 
                            onClick={() => handleDeleteCostoVariable(v.id)}
                            className="text-red-400 hover:text-red-300 transition-colors"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

              </div>
            )}
          </div>

        </div>

        {/* Sección Derecha: Resultados y Simulación Interactiva */}
        <div className="lg:col-span-7 space-y-6">

          {/* Panel de Controles Deslizantes (Volumen y Margen) */}
          <div className="glass-card">
            <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
              <TrendingUp className="text-[hsl(var(--color-primary))]" size={20} />
              Simulador de Escala y Margen
            </h3>

            <div className="space-y-5">
              {/* Deslizador Volumen de Ventas */}
              <div>
                <div className="flex justify-between text-sm font-semibold mb-1">
                  <span>Proyección de Ventas Mensuales:</span>
                  <span className="text-[hsl(var(--color-primary))] font-bold">{volumenVentas} unidades</span>
                </div>
                <input 
                  type="range" 
                  min="5" 
                  max="1000" 
                  step="5"
                  value={volumenVentas} 
                  onChange={(e) => setVolumenVentas(parseInt(e.target.value))}
                  className="w-full accent-[hsl(var(--color-primary))]"
                />
                <div className="flex justify-between text-[10px] text-[hsl(var(--text-muted))] mt-1">
                  <span>5 uds.</span>
                  <span>Impacto directo en dilución de costos fijos</span>
                  <span>1,000 uds.</span>
                </div>
              </div>

              {/* Deslizador Margen de Utilidad Deseado */}
              <div>
                <div className="flex justify-between text-sm font-semibold mb-1">
                  <span>Margen de Utilidad Deseado:</span>
                  <span className="text-[hsl(var(--color-secondary))] font-bold">{margenObjetivo}%</span>
                </div>
                <input 
                  type="range" 
                  min="5" 
                  max="80" 
                  step="1"
                  value={margenObjetivo} 
                  onChange={(e) => handleSaveMargen(parseInt(e.target.value))}
                  className="w-full accent-[hsl(var(--color-secondary))]"
                />
                <div className="flex justify-between text-[10px] text-[hsl(var(--text-muted))] mt-1">
                  <span>5% (Mínimo)</span>
                  <span>Margen porcentual sobre el precio final de venta</span>
                  <span>80% (Premium)</span>
                </div>
              </div>
            </div>
          </div>

          {/* Resultados de Costo y Precio */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            
            {/* Costo Unitario */}
            <div className="glass-card bg-opacity-30 p-4 border-slate-800 flex flex-col justify-between">
              <span className="text-xs text-[hsl(var(--text-secondary))] font-semibold">Costo Total Unitario</span>
              <div className="my-2">
                <span className="text-2xl font-black text-white">${costoUnitarioBase.toFixed(2)}</span>
                <span className="text-xxs block text-[hsl(var(--text-muted))]">Adq: ${costoAdquisicion.toFixed(2)} | Fijo: ${costoFijoUnitario.toFixed(2)}</span>
              </div>
              <p className="text-xxs text-[hsl(var(--text-muted))]">Incluye adquisición + prorrateo de costos fijos y variables unitarios.</p>
            </div>

            {/* Precio Sugerido */}
            <div className="glass-card bg-gradient-to-br from-slate-900 to-indigo-950 bg-opacity-50 p-4 border-[hsl(var(--color-primary))] border-opacity-40 flex flex-col justify-between shadow-lg">
              <span className="text-xs text-[hsl(var(--color-primary))] font-bold flex items-center gap-1">
                <DollarSign size={14} /> Precio Venta Sugerido
              </span>
              <div className="my-2">
                <span className="text-3xl font-black text-[hsl(var(--color-primary))]">${precioSugerido.toFixed(2)}</span>
                {variablesPorcentaje > 0 && (
                  <span className="text-xxs block text-slate-300">Variables % inc: +{(precioSugerido * (variablesPorcentaje / 100)).toFixed(2)}</span>
                )}
              </div>
              <p className="text-xxs text-slate-300 font-medium">Precio recomendado al público para obtener el margen del {margenObjetivo}%.</p>
            </div>

            {/* Utilidad Neta */}
            <div className="glass-card bg-opacity-30 p-4 border-slate-800 flex flex-col justify-between">
              <span className="text-xs text-[hsl(var(--text-secondary))] font-semibold flex items-center gap-1">
                <Percent size={14} /> Utilidad por Unidad
              </span>
              <div className="my-2">
                <span className="text-2xl font-black text-emerald-400">${utilidadPorUnidad.toFixed(2)}</span>
                <span className="text-xxs block text-emerald-500 font-semibold">Utd. Mensual: ${(utilidadPorUnidad * volumenVentas).toFixed(2)}</span>
              </div>
              <p className="text-xxs text-[hsl(var(--text-muted))]">Tu ganancia neta por cada producto vendido a este precio.</p>
            </div>
          </div>

          {/* Gráfico de Punto de Equilibrio */}
          <div className="glass-card bg-opacity-35">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-4">
              <div>
                <h4 className="text-md font-bold text-white">Visualización del Punto de Equilibrio</h4>
                <p className="text-xxs text-[hsl(var(--text-secondary))]">Cruces de curvas de Ingresos vs. Costos Totales.</p>
              </div>

              <div className="bg-slate-900 bg-opacity-80 p-2 rounded-lg border border-slate-800 text-right">
                <p className="text-xxs text-[hsl(var(--text-muted))] font-bold">PUNTO DE EQUILIBRIO</p>
                <p className="text-xs font-extrabold text-[hsl(var(--color-primary))]">
                  {puntoEquilibrioUnidades} unidades <span className="text-[hsl(var(--text-secondary))]">/</span> ${puntoEquilibrioDinero.toLocaleString('es-CO', { maximumFractionDigits: 0 })}
                </p>
              </div>
            </div>

            {precioSugerido <= 0 ? (
              <div className="h-48 flex items-center justify-center border border-dashed border-slate-800 rounded-lg">
                <p className="text-xs text-[hsl(var(--text-muted))] text-center">Registra costos e ingresos válidos para proyectar el gráfico.</p>
              </div>
            ) : (
              <div className="w-full">
                {/* Contenedor SVG Responsivo */}
                <div className="relative w-full h-56 bg-slate-950 bg-opacity-50 rounded-lg p-4 border border-slate-900">
                  <svg className="w-full h-full" viewBox="0 0 500 200" preserveAspectRatio="none">
                    
                    {/* Líneas de Grilla */}
                    <line x1="40" y1="10" x2="40" y2="170" stroke="#1e293b" strokeWidth="1" />
                    <line x1="40" y1="170" x2="480" y2="170" stroke="#1e293b" strokeWidth="1" />
                    
                    {/* Calcular coordenadas dinámicas para SVG */}
                    {(() => {
                      if (!chartData) return null;
                      const { points, maxQty } = chartData;
                      
                      // Encontrar el valor monetario máximo para escalar eje Y
                      const maxMoney = Math.max(
                        ...points.map(p => p.costosTotales),
                        ...points.map(p => p.ingresos)
                      );
                      
                      const getX = (q: number) => 40 + (q / maxQty) * 420;
                      const getY = (m: number) => 170 - (m / maxMoney) * 150;

                      // Coordenadas Punto Equilibrio
                      const peX = getX(puntoEquilibrioUnidades);
                      const peY = getY(puntoEquilibrioDinero);

                      // Path de ingresos (Línea de Ventas)
                      const pathIngresos = points.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${getX(p.q)} ${getY(p.ingresos)}`).join(' ');
                      
                      // Path de costos (Línea de Costo Total)
                      const pathCostos = points.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${getX(p.q)} ${getY(p.costosTotales)}`).join(' ');

                      // Relleno de área de Pérdidas (por debajo del PE) y Ganancias (por encima)
                      const peXValid = peX > 40 && peX < 480;

                      return (
                        <>
                          {/* Área de Pérdidas */}
                          {peXValid && (
                            <polygon 
                              points={`40,${getY(totalCostosFijosMensuales)} ${peX},${peY} 40,${getY(0)}`}
                              fill="rgba(239, 68, 68, 0.05)"
                            />
                          )}
                          
                          {/* Área de Ganancias */}
                          {peXValid && (
                            <polygon 
                              points={`${peX},${peY} 480,${getY(maxQty * precioSugerido)} 480,${getY(totalCostosFijosMensuales + maxQty * (costoAdquisicion + variablesFijos + (precioSugerido * (variablesPorcentaje/100))))}`}
                              fill="rgba(16, 185, 129, 0.05)"
                            />
                          )}

                          {/* Línea Costos Fijos */}
                          <line 
                            x1="40" 
                            y1={getY(totalCostosFijosMensuales)} 
                            x2="480" 
                            y2={getY(totalCostosFijosMensuales)} 
                            stroke="rgba(148, 163, 184, 0.3)" 
                            strokeDasharray="4,4" 
                            strokeWidth="1" 
                          />
                          <text x="45" y={getY(totalCostosFijosMensuales) - 4} fill="rgba(148, 163, 184, 0.7)" fontSize="8">Costos Fijos</text>

                          {/* Línea de Ingresos */}
                          <path d={pathIngresos} fill="none" stroke="hsl(var(--color-primary))" strokeWidth="2.5" />
                          
                          {/* Línea de Costos Totales */}
                          <path d={pathCostos} fill="none" stroke="hsl(var(--color-secondary))" strokeWidth="2.5" />

                          {/* Nodo Punto de Equilibrio */}
                          {peXValid && peY < 170 && peY > 10 && (
                            <>
                              <circle cx={peX} cy={peY} r="5" fill="#ffffff" stroke="hsl(var(--color-accent))" strokeWidth="2" />
                              <line x1={peX} y1={peY} x2={peX} y2="170" stroke="#475569" strokeWidth="0.8" strokeDasharray="2,2" />
                              <line x1="40" y1={peY} x2={peX} y2={peY} stroke="#475569" strokeWidth="0.8" strokeDasharray="2,2" />
                              <text x={peX + 8} y={peY - 4} fill="#ffffff" fontWeight="bold" fontSize="8">PE: {puntoEquilibrioUnidades} uds</text>
                            </>
                          )}

                          {/* Etiquetas de Ejes */}
                          <text x="470" y="185" fill="rgba(148, 163, 184, 0.8)" fontSize="8" textAnchor="end">Volumen (Q)</text>
                          <text x="15" y="20" fill="rgba(148, 163, 184, 0.8)" fontSize="8" transform="rotate(-90 15 20)" textAnchor="end">Monto ($)</text>

                          {/* Leyendas */}
                          <g transform="translate(300, 15)">
                            <circle cx="10" cy="10" r="4" fill="hsl(var(--color-primary))" />
                            <text x="20" y="13" fill="rgba(255,255,255,0.7)" fontSize="8">Ingresos</text>
                            <circle cx="80" cy="10" r="4" fill="hsl(var(--color-secondary))" />
                            <text x="90" y="13" fill="rgba(255,255,255,0.7)" fontSize="8">Costos Totales</text>
                          </g>
                        </>
                      );
                    })()}
                  </svg>
                </div>
                
                <div className="flex justify-between items-center mt-3 text-xxs text-[hsl(var(--text-muted))]">
                  <div className="flex gap-3">
                    <span className="flex items-center gap-1">
                      <span className="inline-block w-2.5 h-1.5 bg-red-500 bg-opacity-20 border border-red-500 border-opacity-40 rounded"></span> Zona de Pérdidas
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="inline-block w-2.5 h-1.5 bg-emerald-500 bg-opacity-20 border border-emerald-500 border-opacity-40 rounded"></span> Zona de Ganancia
                    </span>
                  </div>

                  <span>Volumen proyectado actual: <strong>{volumenVentas} uds</strong></span>
                </div>
              </div>
            )}
          </div>

        </div>

      </div>

    </div>
  );
}
