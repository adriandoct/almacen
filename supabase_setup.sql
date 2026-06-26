-- =========================================================================
-- SCRIPT DE CONFIGURACIÓN DE BASE DE DATOS PARA INVENTA
-- Ejecuta este código en el editor de SQL de Supabase (SQL Editor -> New Query)
-- =========================================================================

-- Habilitar extensión UUID
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Eliminar tablas previas si existen (Precaución)
DROP TABLE IF EXISTS costos_variables CASCADE;
DROP TABLE IF EXISTS costos_fijos CASCADE;
DROP TABLE IF EXISTS movimientos CASCADE;
DROP TABLE IF EXISTS productos CASCADE;

-- 2. Creación de Tablas
-- Tabla de Productos
CREATE TABLE productos (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    nombre VARCHAR(100) NOT NULL,
    descripcion TEXT,
    sku VARCHAR(50) UNIQUE,
    metodo_costeo VARCHAR(10) NOT NULL CHECK (metodo_costeo IN ('CPP', 'PEPS')),
    stock_total INT DEFAULT 0,
    costo_promedio DECIMAL(12, 2) DEFAULT 0.00,
    margen_deseado DECIMAL(5, 2) DEFAULT 30.00,
    logo_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- Tabla de Movimientos (El Ledger)
CREATE TABLE movimientos (
    id BIGSERIAL PRIMARY KEY,
    producto_id UUID REFERENCES productos(id) ON DELETE CASCADE NOT NULL,
    tipo VARCHAR(10) NOT NULL CHECK (tipo IN ('ENTRADA', 'SALIDA')),
    cantidad INT NOT NULL CHECK (cantidad > 0),
    costo_unitario DECIMAL(12, 2) NOT NULL,
    cantidad_disponible INT, -- Unidades disponibles de esta entrada para PEPS
    fecha_transaccion TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- Tabla de Costos Fijos
CREATE TABLE costos_fijos (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    nombre VARCHAR(100) NOT NULL,
    monto DECIMAL(12, 2) NOT NULL DEFAULT 0.00 CHECK (monto >= 0),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- Tabla de Costos Variables
CREATE TABLE costos_variables (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    producto_id UUID REFERENCES productos(id) ON DELETE CASCADE NOT NULL,
    nombre VARCHAR(100) NOT NULL,
    tipo_calculo VARCHAR(15) NOT NULL CHECK (tipo_calculo IN ('FIJO', 'PORCENTAJE')),
    valor DECIMAL(12, 2) NOT NULL DEFAULT 0.00 CHECK (valor >= 0),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- 3. Índices de Rendimiento
CREATE INDEX idx_movimientos_producto ON movimientos(producto_id);
CREATE INDEX idx_movimientos_peps ON movimientos(producto_id, tipo, cantidad_disponible) 
WHERE tipo = 'ENTRADA' AND cantidad_disponible > 0;
CREATE INDEX idx_costos_variables_producto ON costos_variables(producto_id);

-- 4. Funciones Transaccionales (RPC)

-- A. Función para registrar Entradas (Compras/Abastecimiento)
CREATE OR REPLACE FUNCTION registrar_entrada(
  p_producto_id UUID,
  p_cantidad INT,
  p_costo_unitario DECIMAL(12, 2)
) RETURNS VOID AS $$
DECLARE
  v_metodo VARCHAR(10);
  v_stock_anterior INT;
  v_costo_prom_anterior DECIMAL(12, 2);
  v_nuevo_stock INT;
  v_nuevo_costo_prom DECIMAL(12, 2);
BEGIN
  -- Bloquear fila del producto para evitar condiciones de carrera (ACID)
  SELECT metodo_costeo, stock_total, costo_promedio
  INTO v_metodo, v_stock_anterior, v_costo_prom_anterior
  FROM productos
  WHERE id = p_producto_id
  FOR UPDATE;

  v_nuevo_stock := v_stock_anterior + p_cantidad;

  -- Insertar en el ledger
  INSERT INTO movimientos (producto_id, tipo, cantidad, costo_unitario, cantidad_disponible)
  VALUES (p_producto_id, 'ENTRADA', p_cantidad, p_costo_unitario, p_cantidad);

  -- Si el método es CPP, recalcular el costo promedio ponderado
  IF v_metodo = 'CPP' THEN
    IF v_nuevo_stock > 0 THEN
      v_nuevo_costo_prom := ((v_stock_anterior * v_costo_prom_anterior) + (p_cantidad * p_costo_unitario)) / v_nuevo_stock;
    ELSE
      v_nuevo_costo_prom := p_costo_unitario;
    END IF;

    UPDATE productos
    SET stock_total = v_nuevo_stock, costo_promedio = v_nuevo_costo_prom
    WHERE id = p_producto_id;
  ELSE
    -- PEPS solo incrementa stock total
    UPDATE productos
    SET stock_total = v_nuevo_stock
    WHERE id = p_producto_id;
  END IF;
END;
$$ LANGUAGE plpgsql;

-- B. Función para registrar Salidas (Ventas)
CREATE OR REPLACE FUNCTION registrar_salida(
  p_producto_id UUID,
  p_cantidad_a_vender INT
) RETURNS DECIMAL(12, 2) AS $$
DECLARE
  v_metodo VARCHAR(10);
  v_stock_anterior INT;
  v_costo_prom_actual DECIMAL(12, 2);
  v_nuevo_stock INT;
  v_costo_total_venta DECIMAL(12, 2) := 0.00;
  v_cantidad_restante INT := p_cantidad_a_vender;
  r_lote RECORD;
BEGIN
  -- Bloquear producto para garantizar consistencia transaccional (ACID)
  SELECT metodo_costeo, stock_total, costo_promedio
  INTO v_metodo, v_stock_anterior, v_costo_prom_actual
  FROM productos
  WHERE id = p_producto_id
  FOR UPDATE;

  -- Validar si hay suficiente inventario
  IF v_stock_anterior < p_cantidad_a_vender THEN
    RAISE EXCEPTION 'Stock insuficiente para el producto. Disponible: %, Solicitado: %', v_stock_anterior, p_cantidad_a_vender;
  END IF;

  v_nuevo_stock := v_stock_anterior - p_cantidad_a_vender;

  IF v_metodo = 'CPP' THEN
    -- El costo total de venta para CPP es directo
    v_costo_total_venta := p_cantidad_a_vender * v_costo_prom_actual;

    -- Registrar movimiento
    INSERT INTO movimientos (producto_id, tipo, cantidad, costo_unitario, cantidad_disponible)
    VALUES (p_producto_id, 'SALIDA', p_cantidad_a_vender, v_costo_prom_actual, 0);

    -- Actualizar stock
    UPDATE productos SET stock_total = v_nuevo_stock WHERE id = p_producto_id;

  ELSIF v_metodo = 'PEPS' THEN
    -- PEPS (FIFO): Iterar por los lotes disponibles del más antiguo al más nuevo
    FOR r_lote IN 
      SELECT id, cantidad_disponible, costo_unitario 
      FROM movimientos 
      WHERE producto_id = p_producto_id 
        AND tipo = 'ENTRADA' 
        AND cantidad_disponible > 0 
      ORDER BY fecha_transaccion ASC, id ASC
      FOR UPDATE -- Bloquea las filas de lotes específicas
    LOOP
      EXIT WHEN v_cantidad_restante = 0;

      IF r_lote.cantidad_disponible >= v_cantidad_restante THEN
        -- El lote actual cubre toda la salida restante
        v_costo_total_venta := v_costo_total_venta + (v_cantidad_restante * r_lote.costo_unitario);
        
        UPDATE movimientos 
        SET cantidad_disponible = cantidad_disponible - v_cantidad_restante 
        WHERE id = r_lote.id;
        
        v_cantidad_restante := 0;
      ELSE
        -- Agotar el lote actual y pasar al siguiente
        v_costo_total_venta := v_costo_total_venta + (r_lote.cantidad_disponible * r_lote.costo_unitario);
        v_cantidad_restante := v_cantidad_restante - r_lote.cantidad_disponible;
        
        UPDATE movimientos 
        SET cantidad_disponible = 0 
        WHERE id = r_lote.id;
      END IF;
    END LOOP;

    -- Validación final
    IF v_cantidad_restante > 0 THEN
      RAISE EXCEPTION 'Error crítico PEPS: Lotes inconsistentes con el stock total del producto.';
    END IF;

    -- Registrar salida en el ledger con costo unitario promedio equivalente de la venta
    INSERT INTO movimientos (producto_id, tipo, cantidad, costo_unitario, cantidad_disponible)
    VALUES (p_producto_id, 'SALIDA', p_cantidad_a_vender, v_costo_total_venta / p_cantidad_a_vender, 0);

    -- Actualizar stock en tabla productos
    UPDATE productos SET stock_total = v_nuevo_stock WHERE id = p_producto_id;
  END IF;

  RETURN v_costo_total_venta;
END;
$$ LANGUAGE plpgsql;

-- C. Función para Auditoría de Doble Vía
CREATE OR REPLACE FUNCTION auditar_producto(p_producto_id UUID)
RETURNS TABLE (
  stock_total_tabla INT,
  cantidad_disponible_lotes INT,
  diferencia INT,
  estado VARCHAR(20)
) AS $$
DECLARE
  v_stock_tabla INT;
  v_lotes_sum INT;
  v_metodo VARCHAR(10);
BEGIN
  SELECT stock_total, metodo_costeo INTO v_stock_tabla, v_metodo 
  FROM productos 
  WHERE id = p_producto_id;
  
  IF v_metodo = 'PEPS' THEN
    -- En PEPS la suma de cantidad_disponible en entradas debe dar el stock total
    SELECT COALESCE(SUM(cantidad_disponible), 0) INTO v_lotes_sum 
    FROM movimientos 
    WHERE producto_id = p_producto_id AND tipo = 'ENTRADA';
  ELSE
    -- En CPP es la suma algebraica (entradas - salidas)
    SELECT COALESCE(SUM(CASE WHEN tipo = 'ENTRADA' THEN cantidad ELSE -cantidad END), 0) INTO v_lotes_sum
    FROM movimientos
    WHERE producto_id = p_producto_id;
  END IF;

  RETURN QUERY
  SELECT 
    v_stock_tabla, 
    v_lotes_sum, 
    (v_stock_tabla - v_lotes_sum) AS diferencia,
    CASE WHEN v_stock_tabla = v_lotes_sum THEN 'OK'::VARCHAR ELSE 'DISCREPANCIA'::VARCHAR END;
END;
$$ LANGUAGE plpgsql;
