# INVENTA 📊🚀

**Inventa** es una aplicación web innovadora, creativa y altamente visual diseñada para emprendedores. Permite llevar un control de inventario riguroso usando los métodos de costeo más demandados (**PEPS / FIFO** y **CPP / Costo Promedio Ponderado**), al mismo tiempo que provee un simulador financiero de precios dinámico basado en costos fijos, variables y márgenes de utilidad deseados.

La aplicación cuenta con una **arquitectura de base de datos dual**: funciona al 100% de forma local usando `LocalStorage` como base de datos del cliente (ejecutando los mismos algoritmos de cola PEPS y promedio en JavaScript), y se conecta automáticamente a **Supabase (PostgreSQL Cloud)** en cuanto se configuran las variables de entorno.

---

## ✨ Características Principales

1. **Simulador de Precios para Emprendedores:**
   - **Costos Fijos Mensuales:** Registra y calcula el total de tus costos fijos (alquiler, salarios, servicios) y observa cómo se diluyen a medida que ajustas tu volumen proyectado de ventas mediante un control deslizante.
   - **Costos Variables:** Define costos variables específicos por producto (comisiones de pasarela de pago en %, costos de empaque, envíos, etc.).
   - **Fórmula de Margen Neta:** Calcula el precio sugerido de venta real utilizando el margen neto sobre el precio de venta final.
   - **Gráfico de Punto de Equilibrio Dinámico (SVG):** Un gráfico interactivo que visualiza el cruce de las curvas de Ingresos vs. Costos Totales, sombreando las zonas de pérdidas en rojo y ganancias en verde.

2. **Control de Inventario Avanzado:**
   - Registro de productos detallando SKU, descripción, margen objetivo y el método de valuación de inventario (**CPP** o **PEPS**).
   - Panel interactivo para registrar **Entradas (Compras)** indicando costo unitario y cantidad, o **Salidas (Ventas)**.
   - Alertas visuales de stock bajo (menor o igual a 5 unidades).

3. **Libro de Movimientos (Ledger):**
   - Historial cronológico inmutable de transacciones.
   - Para productos con costeo **PEPS (FIFO)**, muestra detalladamente la disponibilidad de stock restante de cada lote de compra en tiempo real (ej. "3 / 10 unidades disponibles").

4. **Auditoría de Doble Vía (Best Practice):**
   - Un mecanismo de validación que contrasta el stock total de la tabla de productos contra la suma de lotes del Ledger de movimientos.
   - En caso de detectar discrepancias de sincronización, ofrece un botón de reparación atómica para reajustar el inventario automáticamente.

5. **Aestética Premium y Moderna:**
   - Interfaz totalmente adaptada a modo oscuro (Dark Slate).
   - Componentes con estilo *Glassmorphic* translúcido, bordes luminiscentes HSL y micro-animaciones fluidas.
   - Tipografía moderna **Outfit** y libre de frameworks pesados de CSS (Vanilla CSS puro).

---

## 🛠️ Tecnologías Utilizadas

- **Frontend:** Next.js (App Router, TypeScript)
- **Persistencia Cloud:** Supabase (PostgreSQL) con funciones almacenadas transaccionales (RPC) para garantizar operaciones ACID.
- **Iconografía:** Lucide React
- **Estilos:** Vanilla CSS (Tailwind CSS-free para máxima velocidad de renderizado y diseño HSL a medida)

---

## 🚀 Instalación y Desarrollo Local

1. Clona el repositorio:
   ```bash
   git clone https://github.com/adriandoct/almacen.git
   cd almacen
   ```

2. Instala las dependencias:
   ```bash
   npm install
   ```

3. Ejecuta el servidor de desarrollo:
   ```bash
   npm run dev
   ```
   Abre [http://localhost:3000](http://localhost:3000) en tu navegador.

---

## 🌐 Configuración de Supabase (Opcional)

Si deseas conectar el proyecto a tu base de datos en la nube de Supabase:

1. Crea un proyecto en [Supabase](https://supabase.com/).
2. Dirígete a **SQL Editor** -> **New Query** en tu panel de Supabase.
3. Copia y ejecuta el contenido del archivo [`supabase_setup.sql`](./supabase_setup.sql) ubicado en la raíz de este proyecto. Esto creará las tablas, índices y funciones almacenadas transaccionales (RPC).
4. Crea un archivo `.env.local` en la raíz de tu proyecto e introduce tus credenciales:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://tu-proyecto.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=tu-anon-key-de-supabase
   ```
5. Reinicia el servidor de desarrollo. La app detectará las variables de entorno y cambiará del modo LocalStorage al modo Cloud Supabase de inmediato.

---

## ☁️ Despliegue en Render

Para desplegar este proyecto Next.js en **Render**:

1. Crea una cuenta en [Render](https://render.com/).
2. Haz clic en **New +** y selecciona **Web Service**.
3. Conecta tu repositorio de GitHub `almacen`.
4. Configura los siguientes parámetros de compilación:
   - **Runtime:** `Node`
   - **Build Command:** `npm run build`
   - **Start Command:** `npm run start`
5. En la sección **Environment Variables**, añade:
   - `NEXT_PUBLIC_SUPABASE_URL` (opcional, tu URL de Supabase)
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` (opcional, tu clave de Supabase)
6. Haz clic en **Deploy Web Service**. ¡Render creará y alojará tu sitio de inmediato!
