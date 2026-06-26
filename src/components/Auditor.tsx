'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { IInventoryService, ResultadoAuditoria } from '@/services/db';
import { ShieldCheck, AlertCircle, RefreshCw, CheckCircle2, AlertOctagon, HelpCircle } from 'lucide-react';

interface AuditorProps {
  service: IInventoryService;
  refreshData: () => void;
}

export default function Auditor({ service, refreshData }: AuditorProps) {
  const [auditResults, setAuditResults] = useState<ResultadoAuditoria[]>([]);
  const [loading, setLoading] = useState(false);
  const [fixingId, setFixingId] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState('');
  const [showInfo, setShowInfo] = useState(true);

  const runAudit = useCallback(async () => {
    setLoading(true);
    setSuccessMessage('');
    try {
      // Esperar un momento para simular proceso de cálculo profundo y dar feedback visual
      await new Promise(resolve => setTimeout(resolve, 800));
      const data = await service.auditarInventario();
      setAuditResults(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [service]);

  const handleFixStock = async (productoId: string) => {
    setFixingId(productoId);
    try {
      await service.corregirStock(productoId);
      setSuccessMessage('El inventario ha sido recalculado e igualado al ledger de transacciones.');
      // Volver a auditar y refrescar datos globales
      const data = await service.auditarInventario();
      setAuditResults(data);
      refreshData();
    } catch (e) {
      console.error(e);
    } finally {
      setFixingId(null);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      runAudit();
    }, 0);
    return () => clearTimeout(timer);
  }, [runAudit]);

  // Métricas
  const totalAudited = auditResults.length;
  const totalHealthy = auditResults.filter(r => r.estado === 'OK').length;
  const totalDiscrepancies = totalAudited - totalHealthy;
  const healthPercentage = totalAudited > 0 ? (totalHealthy / totalAudited) * 100 : 100;

  return (
    <div className="animate-fade-in space-y-6">
      
      {/* Cabecera */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-3xl font-extrabold tracking-tight">
            Auditoría de <span className="gradient-text">Doble Vía</span>
          </h2>
          <p className="text-sm text-[hsl(var(--text-secondary))] mt-1">
            Garantiza la integridad de tus datos cruzando el stock rápido con el historial del ledger.
          </p>
        </div>

        <button 
          onClick={runAudit}
          className="btn btn-primary text-xs py-2.5 px-4 flex items-center gap-1.5 self-end sm:self-auto"
          disabled={loading}
        >
          <RefreshCw className={loading ? 'animate-spin' : ''} size={14} />
          {loading ? 'Ejecutando Auditoría...' : 'Ejecutar Auditoría'}
        </button>
      </div>

      {showInfo && (
        <div className="glass-card bg-opacity-70 border-[hsl(var(--color-primary))] border-opacity-35 p-4 rounded-xl flex items-start justify-between gap-3 animate-fade-in">
          <div className="flex items-start gap-2.5">
            <HelpCircle className="text-[hsl(var(--color-primary))] flex-shrink-0 mt-0.5" size={18} />
            <div className="text-xs text-[hsl(var(--text-secondary))] space-y-1">
              <h4 className="font-bold text-white text-sm">¿Cómo funciona la Auditoría de Doble Vía?</h4>
              <p>
                En los sistemas contables modernos, la tabla de productos mantiene un saldo de stock total precalculado para búsquedas rápidas. 
                Sin embargo, la verdad absoluta del inventario reside en el <strong>Ledger (Libro de Movimientos)</strong>.
              </p>
              <p>
                Este módulo cruza ambas informaciones en tiempo real:
              </p>
              <ul className="list-disc pl-5 space-y-0.5 mt-1 font-medium">
                <li>Suma todos los saldos de lotes activos (en PEPS) o entradas/salidas (en CPP) guardados en el Ledger.</li>
                <li>Compara esa suma con la columna de stock guardada en el perfil del Producto.</li>
                <li>Si existe alguna diferencia (debido a fallos de red o escrituras concurrentes), se marca la alerta y se permite reparar el stock con precisión de milisegundos.</li>
              </ul>
            </div>
          </div>
          <button 
            onClick={() => setShowInfo(false)}
            className="text-[hsl(var(--text-muted))] hover:text-white text-xs px-2"
          >
            ✕
          </button>
        </div>
      )}

      {/* Alerta de Sincronización Exitosa */}
      {successMessage && (
        <div className="bg-emerald-950 bg-opacity-50 border border-emerald-500 p-3 rounded-lg text-xs text-emerald-300 flex items-center gap-2 animate-fade-in">
          <CheckCircle2 size={16} />
          {successMessage}
        </div>
      )}

      {/* Tarjetas de Métricas de Auditoría */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        
        {/* Salud del Sistema */}
        <div className="glass-card bg-opacity-30 md:col-span-2 p-4 flex flex-col justify-between">
          <span className="text-xs text-[hsl(var(--text-secondary))] font-semibold">Salud del Inventario</span>
          <div className="my-3">
            <div className="flex justify-between items-baseline mb-1">
              <span className="text-2xl font-black text-white">{healthPercentage.toFixed(0)}%</span>
              <span className="text-xxs text-[hsl(var(--text-muted))]">Estado: {healthPercentage === 100 ? 'Excelente' : 'Requiere Atención'}</span>
            </div>
            {/* Barra de progreso */}
            <div className="w-full bg-slate-900 rounded-full h-2 overflow-hidden border border-slate-800">
              <div 
                className={`h-full transition-all duration-500 ${
                  healthPercentage === 100 ? 'bg-gradient-to-r from-cyan-400 to-emerald-400' : 'bg-amber-400'
                }`}
                style={{ width: `${healthPercentage}%` }}
              ></div>
            </div>
          </div>
          <p className="text-xxs text-[hsl(var(--text-muted))]">Porcentaje de productos sin discrepancia de base de datos.</p>
        </div>

        {/* Productos Saludables */}
        <div className="glass-card bg-opacity-30 p-4 flex flex-col justify-between">
          <span className="text-xs text-[hsl(var(--text-secondary))] font-semibold flex items-center gap-1">
            <ShieldCheck size={14} className="text-emerald-400" /> Sincronizados
          </span>
          <div className="my-2">
            <span className="text-3xl font-black text-emerald-400">{totalHealthy}</span>
            <span className="text-xxs block text-[hsl(var(--text-muted))]">productos</span>
          </div>
          <p className="text-xxs text-[hsl(var(--text-muted))]">Stock coincide exactamente con el Ledger.</p>
        </div>

        {/* Productos con Discrepancia */}
        <div className="glass-card bg-opacity-30 p-4 flex flex-col justify-between">
          <span className="text-xs text-[hsl(var(--text-secondary))] font-semibold flex items-center gap-1">
            <AlertOctagon size={14} className={totalDiscrepancies > 0 ? 'text-red-400' : 'text-slate-400'} /> Discrepancias
          </span>
          <div className="my-2">
            <span className={`text-3xl font-black ${totalDiscrepancies > 0 ? 'text-red-400' : 'text-slate-400'}`}>
              {totalDiscrepancies}
            </span>
            <span className="text-xxs block text-[hsl(var(--text-muted))]">productos</span>
          </div>
          <p className="text-xxs text-[hsl(var(--text-muted))]">Errores o descuadres detectados en base de datos.</p>
        </div>

      </div>

      {/* Tabla de Resultados */}
      <div className="glass-card overflow-hidden p-0 border-slate-800">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-900 bg-opacity-35 text-[hsl(var(--text-secondary))] font-bold uppercase tracking-wider">
                <th className="p-4">Producto</th>
                <th className="p-4 text-right">Stock en Ficha</th>
                <th className="p-4 text-right">Stock en Ledger</th>
                <th className="p-4 text-right">Diferencia</th>
                <th className="p-4 text-center">Estado de Integridad</th>
                <th className="p-4 text-right">Acción Correctiva</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 divide-opacity-40">
              {auditResults.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-500 font-medium">
                    {loading ? 'Analizando base de datos...' : 'No hay productos creados para auditar.'}
                  </td>
                </tr>
              ) : (
                auditResults.map(r => {
                  const isOk = r.estado === 'OK';
                  return (
                    <tr key={r.producto_id} className="hover:bg-slate-900 hover:bg-opacity-10 transition-colors">
                      <td className="p-4">
                        <span className="font-bold text-white">{r.nombre}</span>
                      </td>
                      <td className="p-4 text-right font-mono font-bold">{r.stock_total_tabla} uds</td>
                      <td className="p-4 text-right font-mono font-bold">{r.cantidad_disponible_lotes} uds</td>
                      <td className={`p-4 text-right font-mono font-bold ${isOk ? 'text-slate-400' : 'text-red-400'}`}>
                        {r.diferencia > 0 ? `+${r.diferencia}` : r.diferencia}
                      </td>
                      <td className="p-4 text-center">
                        {isOk ? (
                          <span className="inline-flex items-center gap-1 bg-emerald-950 bg-opacity-30 border border-emerald-800 text-emerald-400 px-2.5 py-0.5 rounded-full font-bold">
                            <CheckCircle2 size={12} />
                            Sincronizado
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 bg-red-950 bg-opacity-30 border border-red-800 text-red-400 px-2.5 py-0.5 rounded-full font-bold animate-pulse">
                            <AlertCircle size={12} />
                            Descuadrado
                          </span>
                        )}
                      </td>
                      <td className="p-4 text-right">
                        {isOk ? (
                          <span className="text-slate-500 font-medium italic">Sistema saludable</span>
                        ) : (
                          <button 
                            onClick={() => handleFixStock(r.producto_id)}
                            className="btn btn-primary text-[10px] py-1.5 px-3 flex items-center gap-1 ml-auto"
                            disabled={fixingId !== null}
                          >
                            <RefreshCw className={fixingId === r.producto_id ? 'animate-spin' : ''} size={10} />
                            {fixingId === r.producto_id ? 'Corrigiendo...' : 'Reparar Stock'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
}
