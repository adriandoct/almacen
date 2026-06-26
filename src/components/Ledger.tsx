'use client';

import React, { useState } from 'react';
import { Movimiento } from '@/services/db';
import ProductLogo from './ProductLogo';
import { Search, Calendar, Layers, RefreshCw } from 'lucide-react';

interface LedgerProps {
  movements: Movimiento[];
  refreshData: () => void;
}

export default function Ledger({ movements, refreshData }: LedgerProps) {
  const [filterText, setFilterText] = useState('');
  const [filterTipo, setFilterTipo] = useState<'TODOS' | 'ENTRADA' | 'SALIDA'>('TODOS');
  const [isLoading, setIsLoading] = useState(false);

  const handleRefresh = async () => {
    setIsLoading(true);
    await refreshData();
    setIsLoading(false);
  };

  const filteredMovements = movements.filter(m => {
    const prodName = m.producto?.nombre?.toLowerCase() || '';
    const prodSku = m.producto?.sku?.toLowerCase() || '';
    const matchesText = prodName.includes(filterText.toLowerCase()) || prodSku.includes(filterText.toLowerCase());
    
    const matchesTipo = filterTipo === 'TODOS' || m.tipo === filterTipo;

    return matchesText && matchesTipo;
  });

  return (
    <div className="animate-fade-in space-y-6">
      
      {/* Cabecera */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-3xl font-extrabold tracking-tight">
            Libro de <span className="gradient-text">Movimientos</span>
          </h2>
          <p className="text-sm text-[hsl(var(--text-secondary))] mt-1">
            El ledger inmutable del inventario. Consulta el historial de compras, ventas y lotes.
          </p>
        </div>

        <button 
          onClick={handleRefresh}
          className="btn btn-secondary text-xs py-2 px-3 flex items-center gap-1.5 self-end sm:self-auto"
          disabled={isLoading}
        >
          <RefreshCw className={isLoading ? 'animate-spin' : ''} size={14} />
          Sincronizar Ledger
        </button>
      </div>

      {/* Barra de Filtros */}
      <div className="glass-card bg-opacity-30 p-4 border-slate-800 flex flex-col md:flex-row gap-4 items-center">
        
        {/* Búsqueda por texto */}
        <div className="relative w-full md:flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={16} />
          <input 
            type="text" 
            placeholder="Buscar por producto o SKU..." 
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            className="glass-input text-xs pl-10"
          />
        </div>

        {/* Filtro por Tipo */}
        <div className="flex gap-1.5 w-full md:w-auto">
          {(['TODOS', 'ENTRADA', 'SALIDA'] as const).map(tipo => (
            <button
              key={tipo}
              onClick={() => setFilterTipo(tipo)}
              className={`btn text-xs py-2 px-4 flex-1 md:flex-initial transition-all ${
                filterTipo === tipo 
                  ? 'btn-primary' 
                  : 'btn-secondary'
              }`}
            >
              {tipo === 'TODOS' ? 'Todos' : tipo === 'ENTRADA' ? 'Compras (Entradas)' : 'Ventas (Salidas)'}
            </button>
          ))}
        </div>
      </div>

      {/* Tabla del Ledger */}
      <div className="glass-card overflow-hidden p-0 border-slate-800">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-900 bg-opacity-35 text-[hsl(var(--text-secondary))] font-bold uppercase tracking-wider">
                <th className="p-4">ID</th>
                <th className="p-4">Fecha / Hora</th>
                <th className="p-4">Producto (SKU)</th>
                <th className="p-4 text-center">Tipo</th>
                <th className="p-4 text-right">Cantidad</th>
                <th className="p-4 text-right">Costo Unit.</th>
                <th className="p-4 text-right">Valor Total</th>
                <th className="p-4 text-center">Detalle PEPS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 divide-opacity-40">
              {filteredMovements.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-slate-500 font-medium">
                    No se encontraron movimientos que coincidan con la búsqueda.
                  </td>
                </tr>
              ) : (
                filteredMovements.map(m => {
                  const valorTotal = m.cantidad * m.costo_unitario;
                  const isEntrada = m.tipo === 'ENTRADA';

                  return (
                    <tr key={m.id} className="hover:bg-slate-900 hover:bg-opacity-10 transition-colors">
                      {/* ID */}
                      <td className="p-4 font-mono font-bold text-slate-400">#{m.id}</td>
                      
                      {/* Fecha */}
                      <td className="p-4 whitespace-nowrap text-slate-300">
                        <span className="flex items-center gap-1">
                          <Calendar size={12} className="text-slate-500" />
                          {new Date(m.fecha_transaccion).toLocaleDateString('es-CO')}
                          <span className="text-[10px] text-slate-500">
                            {new Date(m.fecha_transaccion).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                          </span>
                        </span>
                      </td>

                      {/* Producto con Logo */}
                      <td className="p-4">
                        {m.producto ? (
                          <div className="flex items-center gap-2.5">
                            <ProductLogo logoUrl={m.producto.logo_url} size={16} />
                            <div>
                              <p className="font-bold text-white leading-normal">{m.producto.nombre}</p>
                              <p className="text-[10px] text-[hsl(var(--text-muted))] font-mono">{m.producto.sku}</p>
                            </div>
                          </div>
                        ) : (
                          <span className="text-[hsl(var(--text-muted))] italic">Producto eliminado</span>
                        )}
                      </td>

                      {/* Tipo */}
                      <td className="p-4 text-center">
                        {isEntrada ? (
                          <span className="badge badge-entrada">ENTRADA</span>
                        ) : (
                          <span className="badge badge-salida">SALIDA</span>
                        )}
                      </td>

                      {/* Cantidad */}
                      <td className="p-4 text-right font-bold text-slate-200">
                        {isEntrada ? '+' : '-'}{m.cantidad}
                      </td>

                      {/* Costo Unitario */}
                      <td className="p-4 text-right font-mono text-slate-300">
                        ${m.costo_unitario.toFixed(2)}
                      </td>

                      {/* Valor Total */}
                      <td className="p-4 text-right font-mono font-bold text-white">
                        ${valorTotal.toFixed(2)}
                      </td>

                      {/* Detalle PEPS (Lotes) */}
                      <td className="p-4 text-center">
                        {isEntrada ? (
                          m.cantidad_disponible > 0 ? (
                            <span className="inline-flex items-center gap-1 bg-violet-950 bg-opacity-40 border border-violet-800 text-violet-300 px-2 py-0.5 rounded-full text-[10px] font-semibold">
                              <Layers size={10} />
                              {m.cantidad_disponible} / {m.cantidad} disponibles
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 bg-slate-900 border border-slate-800 text-slate-500 px-2 py-0.5 rounded-full text-[10px]">
                              Agotado (FIFO)
                            </span>
                          )
                        ) : (
                          <span className="text-slate-600">-</span>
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
