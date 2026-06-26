import { createClient, SupabaseClient } from '@supabase/supabase-js';

// ==========================================
// 1. Interfaces y Tipos de Datos
// ==========================================

export interface Producto {
  id: string;
  nombre: string;
  descripcion: string;
  sku: string;
  metodo_costeo: 'CPP' | 'PEPS';
  stock_total: number;
  costo_promedio: number;
  margen_deseado: number;
  logo_url?: string;
  created_at: string;
}

export interface Movimiento {
  id: number | string;
  producto_id: string;
  tipo: 'ENTRADA' | 'SALIDA';
  cantidad: number;
  costo_unitario: number;
  cantidad_disponible: number; // Solo relevante para PEPS (unidades restantes en este lote)
  fecha_transaccion: string;
  producto?: { nombre: string; sku: string; logo_url?: string }; // Carga opcional
}

export interface CostoFijo {
  id: string;
  nombre: string;
  monto: number;
  created_at: string;
}

export interface CostoVariable {
  id: string;
  producto_id: string;
  nombre: string;
  tipo_calculo: 'FIJO' | 'PORCENTAJE';
  valor: number;
  created_at: string;
}

export interface ResultadoAuditoria {
  producto_id: string;
  nombre: string;
  stock_total_tabla: number;
  cantidad_disponible_lotes: number;
  diferencia: number;
  estado: 'OK' | 'DISCREPANCIA';
}

export interface IInventoryService {
  isSupabase: boolean;
  // Productos
  obtenerProductos(): Promise<Producto[]>;
  obtenerProducto(id: string): Promise<Producto | null>;
  crearProducto(producto: Omit<Producto, 'id' | 'stock_total' | 'costo_promedio' | 'created_at'>): Promise<Producto>;
  actualizarProducto(id: string, updates: Partial<Producto>): Promise<Producto>;
  eliminarProducto(id: string): Promise<boolean>;
  
  // Movimientos / Ledger
  obtenerMovimientos(productoId?: string): Promise<Movimiento[]>;
  registrarEntrada(productoId: string, cantidad: number, costoUnitario: number): Promise<void>;
  registrarSalida(productoId: string, cantidad: number): Promise<number>; // Retorna costo_total_venta
  
  // Costos Fijos
  obtenerCostosFijos(): Promise<CostoFijo[]>;
  crearCostoFijo(nombre: string, monto: number): Promise<CostoFijo>;
  eliminarCostoFijo(id: string): Promise<boolean>;
  
  // Costos Variables
  obtenerCostosVariables(productoId: string): Promise<CostoVariable[]>;
  crearCostoVariable(costo: Omit<CostoVariable, 'id' | 'created_at'>): Promise<CostoVariable>;
  eliminarCostoVariable(id: string): Promise<boolean>;

  // Auditoría
  auditarInventario(productoId?: string): Promise<ResultadoAuditoria[]>;
  corregirStock(productoId: string): Promise<void>;
}

// Helper para generar UUIDs en LocalStorage
const generateUUID = () => {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
};

// ==========================================
// 2. Implementación de LocalStorage (Fallback)
// ==========================================

export class LocalStorageService implements IInventoryService {
  public isSupabase = false;

  private getKeys() {
    return {
      productos: 'inventa_productos',
      movimientos: 'inventa_movimientos',
      costosFijos: 'inventa_costos_fijos',
      costosVariables: 'inventa_costos_variables',
    };
  }

  private getData<T>(key: string, defaultValue: T): T {
    if (typeof window === 'undefined') return defaultValue;
    const data = localStorage.getItem(key);
    return data ? JSON.parse(data) : defaultValue;
  }

  private setData<T>(key: string, value: T): void {
    if (typeof window === 'undefined') return;
    localStorage.setItem(key, JSON.stringify(value));
  }

  // --- Productos ---
  async obtenerProductos(): Promise<Producto[]> {
    return this.getData<Producto[]>(this.getKeys().productos, []);
  }

  async obtenerProducto(id: string): Promise<Producto | null> {
    const productos = await this.obtenerProductos();
    return productos.find(p => p.id === id) || null;
  }

  async crearProducto(prod: Omit<Producto, 'id' | 'stock_total' | 'costo_promedio' | 'created_at'>): Promise<Producto> {
    const productos = await this.obtenerProductos();
    
    // Validar SKU único
    if (productos.some(p => p.sku.toLowerCase() === prod.sku.toLowerCase())) {
      throw new Error(`Ya existe un producto con el SKU: ${prod.sku}`);
    }

    const nuevo: Producto = {
      ...prod,
      id: generateUUID(),
      stock_total: 0,
      costo_promedio: 0,
      created_at: new Date().toISOString(),
    };
    productos.push(nuevo);
    this.setData(this.getKeys().productos, productos);
    return nuevo;
  }

  async actualizarProducto(id: string, updates: Partial<Producto>): Promise<Producto> {
    const productos = await this.obtenerProductos();
    const idx = productos.findIndex(p => p.id === id);
    if (idx === -1) throw new Error('Producto no encontrado');
    
    productos[idx] = { ...productos[idx], ...updates };
    this.setData(this.getKeys().productos, productos);
    return productos[idx];
  }

  async eliminarProducto(id: string): Promise<boolean> {
    let productos = await this.obtenerProductos();
    const lengthBefore = productos.length;
    productos = productos.filter(p => p.id !== id);
    this.setData(this.getKeys().productos, productos);

    // Cascading delete
    let movimientos = this.getData<Movimiento[]>(this.getKeys().movimientos, []);
    movimientos = movimientos.filter(m => m.producto_id !== id);
    this.setData(this.getKeys().movimientos, movimientos);

    let variables = this.getData<CostoVariable[]>(this.getKeys().costosVariables, []);
    variables = variables.filter(v => v.producto_id !== id);
    this.setData(this.getKeys().costosVariables, variables);

    return lengthBefore > productos.length;
  }

  // --- Movimientos / Algoritmos PEPS y CPP ---
  async obtenerMovimientos(productoId?: string): Promise<Movimiento[]> {
    const movimientos = this.getData<Movimiento[]>(this.getKeys().movimientos, []);
    const productos = await this.obtenerProductos();
    const prodMap = new Map(productos.map(p => [p.id, p]));

    const mapped = movimientos.map(m => ({
      ...m,
      producto: prodMap.has(m.producto_id)
        ? { 
            nombre: prodMap.get(m.producto_id)!.nombre, 
            sku: prodMap.get(m.producto_id)!.sku,
            logo_url: prodMap.get(m.producto_id)!.logo_url 
          }
        : undefined,
    }));

    if (productoId) {
      return mapped.filter(m => m.producto_id === productoId);
    }
    // Ordenar de más reciente a más antiguo
    return mapped.sort((a, b) => new Date(b.fecha_transaccion).getTime() - new Date(a.fecha_transaccion).getTime());
  }

  async registrarEntrada(productoId: string, cantidad: number, costoUnitario: number): Promise<void> {
    const productos = await this.obtenerProductos();
    const prodIdx = productos.findIndex(p => p.id === productoId);
    if (prodIdx === -1) throw new Error('Producto no encontrado');

    const producto = productos[prodIdx];
    const stockAnterior = producto.stock_total;
    const nuevoStock = stockAnterior + cantidad;

    const movimientos = this.getData<Movimiento[]>(this.getKeys().movimientos, []);
    const nuevoId = movimientos.length > 0 ? Math.max(...movimientos.map(m => Number(m.id))) + 1 : 1;

    // Registrar Entrada
    const entrada: Movimiento = {
      id: nuevoId,
      producto_id: productoId,
      tipo: 'ENTRADA',
      cantidad,
      costo_unitario: costoUnitario,
      cantidad_disponible: cantidad, // Al inicio, todo el lote está disponible
      fecha_transaccion: new Date().toISOString(),
    };
    movimientos.push(entrada);

    // Calcular CPP si aplica
    if (producto.metodo_costeo === 'CPP') {
      const costoPromedioAnterior = producto.costo_promedio;
      const nuevoCostoPromedio = nuevoStock > 0 
        ? ((stockAnterior * costoPromedioAnterior) + (cantidad * costoUnitario)) / nuevoStock
        : costoUnitario;
      
      producto.costo_promedio = Number(nuevoCostoPromedio.toFixed(4));
    }

    producto.stock_total = nuevoStock;
    productos[prodIdx] = producto;

    this.setData(this.getKeys().productos, productos);
    this.setData(this.getKeys().movimientos, movimientos);
  }

  async registrarSalida(productoId: string, cantidadVenta: number): Promise<number> {
    const productos = await this.obtenerProductos();
    const prodIdx = productos.findIndex(p => p.id === productoId);
    if (prodIdx === -1) throw new Error('Producto no encontrado');

    const producto = productos[prodIdx];
    if (producto.stock_total < cantidadVenta) {
      throw new Error(`Stock insuficiente. Disponible: ${producto.stock_total}, Requerido: ${cantidadVenta}`);
    }

    const nuevoStock = producto.stock_total - cantidadVenta;
    const movimientos = this.getData<Movimiento[]>(this.getKeys().movimientos, []);
    const nuevoId = movimientos.length > 0 ? Math.max(...movimientos.map(m => Number(m.id))) + 1 : 1;

    let costoTotalVenta = 0;

    if (producto.metodo_costeo === 'CPP') {
      // Para CPP, la salida toma el costo promedio actual del producto
      costoTotalVenta = cantidadVenta * producto.costo_promedio;

      const salida: Movimiento = {
        id: nuevoId,
        producto_id: productoId,
        tipo: 'SALIDA',
        cantidad: cantidadVenta,
        costo_unitario: producto.costo_promedio,
        cantidad_disponible: 0,
        fecha_transaccion: new Date().toISOString(),
      };
      movimientos.push(salida);
    } else {
      // Para PEPS (FIFO), consumimos los lotes disponibles del más antiguo al más reciente
      let cantidadPorSurtir = cantidadVenta;
      
      // Filtrar lotes de entrada con saldo disponible y ordenarlos por fecha y ID
      const lotesDisponibles = movimientos
        .filter(m => m.producto_id === productoId && m.tipo === 'ENTRADA' && m.cantidad_disponible > 0)
        .sort((a, b) => {
          const dateDiff = new Date(a.fecha_transaccion).getTime() - new Date(b.fecha_transaccion).getTime();
          if (dateDiff !== 0) return dateDiff;
          return Number(a.id) - Number(b.id);
        });

      for (const lote of lotesDisponibles) {
        if (cantidadPorSurtir === 0) break;

        // Buscar el lote original en la lista global de movimientos para actualizarlo
        const originalLoteIdx = movimientos.findIndex(m => m.id === lote.id);
        if (originalLoteIdx === -1) continue;

        if (movimientos[originalLoteIdx].cantidad_disponible >= cantidadPorSurtir) {
          // El lote actual cubre toda la demanda restante
          costoTotalVenta += cantidadPorSurtir * movimientos[originalLoteIdx].costo_unitario;
          movimientos[originalLoteIdx].cantidad_disponible -= cantidadPorSurtir;
          cantidadPorSurtir = 0;
        } else {
          // Consumir lote completo y seguir con el siguiente
          costoTotalVenta += movimientos[originalLoteIdx].cantidad_disponible * movimientos[originalLoteIdx].costo_unitario;
          cantidadPorSurtir -= movimientos[originalLoteIdx].cantidad_disponible;
          movimientos[originalLoteIdx].cantidad_disponible = 0;
        }
      }

      if (cantidadPorSurtir > 0) {
        throw new Error('Error crítico PEPS: Discrepancia interna de lotes con stock total.');
      }

      // Registrar la salida global con el costo unitario promedio ponderado de esta salida
      const costoUnitarioEquivalente = costoTotalVenta / cantidadVenta;
      const salida: Movimiento = {
        id: nuevoId,
        producto_id: productoId,
        tipo: 'SALIDA',
        cantidad: cantidadVenta,
        costo_unitario: Number(costoUnitarioEquivalente.toFixed(4)),
        cantidad_disponible: 0,
        fecha_transaccion: new Date().toISOString(),
      };
      movimientos.push(salida);
    }

    // Actualizar stock del producto
    producto.stock_total = nuevoStock;
    productos[prodIdx] = producto;

    this.setData(this.getKeys().productos, productos);
    this.setData(this.getKeys().movimientos, movimientos);

    return costoTotalVenta;
  }

  // --- Costos Fijos ---
  async obtenerCostosFijos(): Promise<CostoFijo[]> {
    return this.getData<CostoFijo[]>(this.getKeys().costosFijos, []);
  }

  async crearCostoFijo(nombre: string, monto: number): Promise<CostoFijo> {
    const costos = await this.obtenerCostosFijos();
    const nuevo: CostoFijo = {
      id: generateUUID(),
      nombre,
      monto,
      created_at: new Date().toISOString(),
    };
    costos.push(nuevo);
    this.setData(this.getKeys().costosFijos, costos);
    return nuevo;
  }

  async eliminarCostoFijo(id: string): Promise<boolean> {
    let costos = await this.obtenerCostosFijos();
    const lengthBefore = costos.length;
    costos = costos.filter(c => c.id !== id);
    this.setData(this.getKeys().costosFijos, costos);
    return lengthBefore > costos.length;
  }

  // --- Costos Variables ---
  async obtenerCostosVariables(productoId: string): Promise<CostoVariable[]> {
    const variables = this.getData<CostoVariable[]>(this.getKeys().costosVariables, []);
    return variables.filter(v => v.producto_id === productoId);
  }

  async crearCostoVariable(costo: Omit<CostoVariable, 'id' | 'created_at'>): Promise<CostoVariable> {
    const variables = this.getData<CostoVariable[]>(this.getKeys().costosVariables, []);
    const nuevo: CostoVariable = {
      ...costo,
      id: generateUUID(),
      created_at: new Date().toISOString(),
    };
    variables.push(nuevo);
    this.setData(this.getKeys().costosVariables, variables);
    return nuevo;
  }

  async eliminarCostoVariable(id: string): Promise<boolean> {
    let variables = this.getData<CostoVariable[]>(this.getKeys().costosVariables, []);
    const lengthBefore = variables.length;
    variables = variables.filter(v => v.id !== id);
    this.setData(this.getKeys().costosVariables, variables);
    return lengthBefore > variables.length;
  }

  // --- Auditoría / Doble Vía de Verificación ---
  async auditarInventario(productoId?: string): Promise<ResultadoAuditoria[]> {
    const productos = await this.obtenerProductos();
    const movimientos = this.getData<Movimiento[]>(this.getKeys().movimientos, []);
    
    const targets = productoId ? productos.filter(p => p.id === productoId) : productos;
    
    return targets.map(prod => {
      let sumLotes = 0;
      if (prod.metodo_costeo === 'PEPS') {
        // En PEPS, sumamos la columna cantidad_disponible de los lotes de entrada
        sumLotes = movimientos
          .filter(m => m.producto_id === prod.id && m.tipo === 'ENTRADA')
          .reduce((sum, m) => sum + (m.cantidad_disponible || 0), 0);
      } else {
        // En CPP, auditamos restando salidas a las entradas
        const entradas = movimientos.filter(m => m.producto_id === prod.id && m.tipo === 'ENTRADA').reduce((sum, m) => sum + m.cantidad, 0);
        const salidas = movimientos.filter(m => m.producto_id === prod.id && m.tipo === 'SALIDA').reduce((sum, m) => sum + m.cantidad, 0);
        sumLotes = entradas - salidas;
      }

      return {
        producto_id: prod.id,
        nombre: prod.nombre,
        stock_total_tabla: prod.stock_total,
        cantidad_disponible_lotes: sumLotes,
        diferencia: prod.stock_total - sumLotes,
        estado: prod.stock_total === sumLotes ? 'OK' : 'DISCREPANCIA',
      };
    });
  }

  async corregirStock(productoId: string): Promise<void> {
    const audit = await this.auditarInventario(productoId);
    if (audit.length === 0) return;
    
    const result = audit[0];
    if (result.estado === 'OK') return;

    // Si hay discrepancia, corregimos la tabla de productos para que refleje el ledger de lotes
    const productos = await this.obtenerProductos();
    const idx = productos.findIndex(p => p.id === productoId);
    if (idx !== -1) {
      productos[idx].stock_total = result.cantidad_disponible_lotes;
      this.setData(this.getKeys().productos, productos);
    }
  }
}

interface SupabaseMovimientoRow {
  id: number;
  producto_id: string;
  tipo: 'ENTRADA' | 'SALIDA';
  cantidad: number;
  costo_unitario: number;
  cantidad_disponible: number;
  fecha_transaccion: string;
  productos: {
    nombre: string;
    sku: string;
    logo_url: string | null;
  } | null;
}

// ==========================================
// 3. Implementación de Supabase (Backend/Cloud)
// ==========================================

export class SupabaseService implements IInventoryService {
  public isSupabase = true;
  private client: SupabaseClient;

  constructor(url: string, anonKey: string) {
    this.client = createClient(url, anonKey);
  }

  // --- Productos ---
  async obtenerProductos(): Promise<Producto[]> {
    const { data, error } = await this.client
      .from('productos')
      .select('*')
      .order('nombre', { ascending: true });
    if (error) throw error;
    return data || [];
  }

  async obtenerProducto(id: string): Promise<Producto | null> {
    const { data, error } = await this.client
      .from('productos')
      .select('*')
      .eq('id', id)
      .single();
    if (error) return null;
    return data;
  }

  async crearProducto(prod: Omit<Producto, 'id' | 'stock_total' | 'costo_promedio' | 'created_at'>): Promise<Producto> {
    const { data, error } = await this.client
      .from('productos')
      .insert([prod])
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  async actualizarProducto(id: string, updates: Partial<Producto>): Promise<Producto> {
    const { data, error } = await this.client
      .from('productos')
      .update(updates)
      .eq('id', id)
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  async eliminarProducto(id: string): Promise<boolean> {
    const { error } = await this.client
      .from('productos')
      .delete()
      .eq('id', id);
    return !error;
  }

  // --- Movimientos ---
  async obtenerMovimientos(productoId?: string): Promise<Movimiento[]> {
    let query = this.client
      .from('movimientos')
      .select('*, productos(nombre, sku, logo_url)')
      .order('fecha_transaccion', { ascending: false });
    
    if (productoId) {
      query = query.eq('producto_id', productoId);
    }

    const { data, error } = await query;
    if (error) throw error;
    
    const rows = (data || []) as unknown as SupabaseMovimientoRow[];
    
    return rows.map(m => ({
      id: m.id,
      producto_id: m.producto_id,
      tipo: m.tipo,
      cantidad: m.cantidad,
      costo_unitario: Number(m.costo_unitario),
      cantidad_disponible: m.cantidad_disponible,
      fecha_transaccion: m.fecha_transaccion,
      producto: m.productos ? { nombre: m.productos.nombre, sku: m.productos.sku, logo_url: m.productos.logo_url || undefined } : undefined,
    }));
  }

  async registrarEntrada(productoId: string, cantidad: number, costoUnitario: number): Promise<void> {
    // Llamada al RPC de Supabase para ejecutar la transacción atómica SQL
    const { error } = await this.client.rpc('registrar_entrada', {
      p_producto_id: productoId,
      p_cantidad: cantidad,
      p_costo_unitario: costoUnitario,
    });
    if (error) throw error;
  }

  async registrarSalida(productoId: string, cantidad: number): Promise<number> {
    // Llamada al RPC de Supabase para ejecutar la salida transaccional (PEPS/CPP)
    const { data, error } = await this.client.rpc('registrar_salida', {
      p_producto_id: productoId,
      p_cantidad_a_vender: cantidad,
    });
    if (error) throw error;
    return Number(data);
  }

  // --- Costos Fijos ---
  async obtenerCostosFijos(): Promise<CostoFijo[]> {
    const { data, error } = await this.client
      .from('costos_fijos')
      .select('*')
      .order('nombre', { ascending: true });
    if (error) throw error;
    return data || [];
  }

  async crearCostoFijo(nombre: string, monto: number): Promise<CostoFijo> {
    const { data, error } = await this.client
      .from('costos_fijos')
      .insert([{ nombre, monto }])
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  async eliminarCostoFijo(id: string): Promise<boolean> {
    const { error } = await this.client
      .from('costos_fijos')
      .delete()
      .eq('id', id);
    return !error;
  }

  // --- Costos Variables ---
  async obtenerCostosVariables(productoId: string): Promise<CostoVariable[]> {
    const { data, error } = await this.client
      .from('costos_variables')
      .select('*')
      .eq('producto_id', productoId)
      .order('nombre', { ascending: true });
    if (error) throw error;
    return data || [];
  }

  async crearCostoVariable(costo: Omit<CostoVariable, 'id' | 'created_at'>): Promise<CostoVariable> {
    const { data, error } = await this.client
      .from('costos_variables')
      .insert([costo])
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  async eliminarCostoVariable(id: string): Promise<boolean> {
    const { error } = await this.client
      .from('costos_variables')
      .delete()
      .eq('id', id);
    return !error;
  }

  // --- Auditoría / Doble Vía ---
  async auditarInventario(productoId?: string): Promise<ResultadoAuditoria[]> {
    if (productoId) {
      const { data, error } = await this.client.rpc('auditar_producto', {
        p_producto_id: productoId,
      });
      if (error) throw error;
      
      const prod = await this.obtenerProducto(productoId);
      return [{
        producto_id: productoId,
        nombre: prod ? prod.nombre : '',
        stock_total_tabla: data[0]?.stock_total_tabla || 0,
        cantidad_disponible_lotes: data[0]?.cantidad_disponible_lotes || 0,
        diferencia: data[0]?.diferencia || 0,
        estado: data[0]?.estado || 'OK',
      }];
    } else {
      const productos = await this.obtenerProductos();
      const results: ResultadoAuditoria[] = [];
      for (const p of productos) {
        const { data, error } = await this.client.rpc('auditar_producto', {
          p_producto_id: p.id,
        });
        if (!error && data && data.length > 0) {
          results.push({
            producto_id: p.id,
            nombre: p.nombre,
            stock_total_tabla: data[0].stock_total_tabla,
            cantidad_disponible_lotes: data[0].cantidad_disponible_lotes,
            diferencia: data[0].diferencia,
            estado: data[0].estado,
          });
        }
      }
      return results;
    }
  }

  async corregirStock(productoId: string): Promise<void> {
    const audit = await this.auditarInventario(productoId);
    if (audit.length === 0) return;
    
    const result = audit[0];
    if (result.estado === 'OK') return;

    // Actualizar directamente la tabla de productos para sincronizarla con el ledger
    const { error } = await this.client
      .from('productos')
      .update({ stock_total: result.cantidad_disponible_lotes })
      .eq('id', productoId);
    if (error) throw error;
  }
}

// ==========================================
// 4. Instancia e Inicialización del Servicio
// ==========================================

let serviceInstance: IInventoryService | null = null;

export const getInventoryService = (): IInventoryService => {
  if (serviceInstance) return serviceInstance;

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (supabaseUrl && supabaseAnonKey && supabaseUrl !== '' && supabaseAnonKey !== '') {
    try {
      serviceInstance = new SupabaseService(supabaseUrl, supabaseAnonKey);
      console.log('Inventa: Utilizando base de datos Supabase en la nube.');
    } catch (e) {
      console.warn('Error inicializando Supabase Client, cayendo en LocalStorage: ', e);
      serviceInstance = new LocalStorageService();
    }
  } else {
    serviceInstance = new LocalStorageService();
    console.log('Inventa: No se detectaron variables de Supabase. Modo LocalStorage fallback activado.');
  }

  return serviceInstance;
};
