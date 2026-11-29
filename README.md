# Mankerz Eats (`eats.mankerz.xyz`)

**SaaS Gastronómico Multi-Tenant de Nueva Generación** construido para hamburgueserías, cafeterías y restaurantes.

Desarrollado con **Next.js 15 (App Router)**, **React 19**, **TypeScript**, **Tailwind CSS (Dark Mode)**, **Supabase (PostgreSQL, Auth, Storage, Realtime)**, **Leaflet** (OpenStreetMap con filtro Dark Mode nativo sin marcas de agua ni API keys) y **OpenAI / OSRM** para optimización logística de entregas con costo $0.

---

## 🌟 Características Principales

### 1. Multi-Tenant Nativo & Enrutamiento Dinámico
- Rutas automáticas por slug de negocio: `/[negocio]` (ej. `/mankerz-burger` y `/mankerz-cafe`).
- Semilla con múltiples verticales gastronómicas preconfiguradas:
  - **Hamburguesería:** Smash burgers, combos, papas, bebidas, cervezas.
  - **Cafetería de Especialidad:** Café espresso, filtrados, pastelería y opciones brunch.
- Middleware de control que valida estado de suscripción (`status === 'suspended'` + vencimiento de `grace_period_ends_at`). Si se excede, muestra pantalla premium de suspensión con contacto a soporte.
- Protección RBAC de rutas:
  - `owner` ➡️ `/[negocio]/admin`
  - `staff` ➡️ `/[negocio]/staff` (KDS)
  - `driver` ➡️ `/[negocio]/delivery`

### 2. Vista Cliente Final (`/[negocio]`)
- **Selector de Sucursales:** Filtra modalidades activas por local (`enable_delivery`, `enable_takeaway`, `enable_dine_in`).
- **Enlace directo a Google Maps:** Acceso en un toque a la ubicación física de la sucursal seleccionada.
- **Autodetección de Mesa QR:** Si ingresa con `?mesa=12`, bloquea el modo en `Consumo en local` (`dine_in`), fija la mesa en `12` y oculta datos de envío.
- **Catálogo & Modificadores Dinámicos:** Selector visual de opciones (Simple, Doble, Triple, Cuádruple, Quíntuple, Séxtuple, tipos de leche, adicionales) con cálculo en vivo de totales.
- **Checkout Inteligente con Dirección Estructurada:**
  - Formulario completo con Calle, Número/Altura, Piso/Depto e Indicaciones de Entrega.
  - Búsqueda geocodificada gratuita **Nominatim OpenStreetMap** y ajuste de pin arrastrable en mapa Leaflet Dark Mode.
  - Banner en vivo con la dirección exacta formateada.
  - Opciones de pago: Mercado Pago, Transferencia (con botón de copia de Alias/CBU) y Efectivo obligatorio con cálculo automático de vuelto (`change_due`).
  - Redirección automática al tracking en vivo `/[negocio]/order/[id]`.

### 3. Modificadores y Catálogo sin Código (`/[negocio]/admin`)
- **Constructor Visual de Grupos de Adicionales:** El administrador puede configurar grupos de variantes (ej: "Cantidad de medallones", "Tipo de leche", "Extras") con límites mínimo/máximo y precio adicional sin necesidad de programar.

### 3. Tracking en Vivo con Lógica de Paradas Múltiples (`/[negocio]/order/[id]`)
- **Salón o Retiro:** Vista minimalista sin mapa con número de pedido, mesa y estado en tiempo real.
- **Delivery con Mapa Leaflet Dark:**
  - Pines personalizados para Sucursal y Domicilio del Cliente con tiles CartoDB Dark Matter.
  - **Lógica Crítica de Paradas Múltiples:**
    - Si el pedido está `in_transit` pero tiene paradas previas (`stop_order > current_stop_index`), muestra banner informativo: *"Tu delivery está en viaje, pero está haciendo otras entregas"*.
    - Cuando el repartidor entrega la parada previa y alcanza el `stop_order` del cliente, la interfaz se actualiza al instante vía **Supabase Realtime**, traza la ruta directa y dispara alerta visual + Web Notification: *"¡Tu delivery terminó la entrega anterior y ya va directo a tu casa!"*.
  - Incluye barra simuladora para probar estados en MVP.

### 4. Tablero KDS de Cocina (`/[negocio]/staff`)
- **Desktop-First Kanban:** Columnas *Pendientes*, *En Cocina / Preparación*, *Listos / Esperando Delivery*.
- Badges visuales por canal: `DELIVERY` (amarillo), `MESA X` (azul), `RETIRO` (verde).
- Resalta claramente: **"Paga con $X — Llevar vuelto: $Y"** para pedidos en efectivo.
- Pedidos de salón o retiro se cierran directo en cocina y **nunca** van a la cola de repartidores.
- Pedidos de delivery avanzan a `waiting_delivery` y aparecen de inmediato al cadete.

### 5. Vista Repartidor con IA (`/[negocio]/delivery`)
- **Mobile-First:** Diseñada para uso ágil en moto o bicicleta.
- Lista pedidos listos para despacho.
- **Botón "Calcular Ruta Óptima (IA + Mapa)":**
  - Envía las coordenadas a `/api/optimize-route`.
  - Calcula matriz de distancias reales con OSRM (`router.project-osrm.org`).
  - Prioriza con OpenAI (`gpt-4o-mini`) balanceando menor recorrido y tiempo de espera de cada cliente. Fallback automático a ordenamiento por distancia si no hay API Key.
  - Guarda la ruta en `delivery_routes`, asigna `stop_order` a cada pedido y traza la polilínea completa en el mapa oscuro.
- Botón de navegación externa hacia Google Maps.
- Botón de 1 toque **"Marcar como Entregado"** (avanza `current_stop_index` y notifica al siguiente cliente).
- Botón para registrar incidencias en `delivery_notes`.

### 6. Panel Admin (`/[negocio]/admin` y `/[negocio]/admin/billing`)
- **Sucursales:** Gestión de locales con mapa interactivo y switches independientes de canales.
- **Generador de Códigos QR:** Genera e imprime planillas de QRs para rangos de mesas (Mesa 1 a 15) con `qrcode.react`.
- **Catálogo Centralizado:** Crear platos una sola vez con matriz de visibilidad (`is_visible`) y stock (`is_available`) por sucursal.
- **Compresión WebP Automática:** Compresión en el cliente con `browser-image-compression` (800px, calidad 0.8) antes de subir a Supabase Storage.
- **Suscripción (`/billing`):** Monitoreo de estado de cuenta, días restantes y período de gracia.

---

## 🛠️ Instalación y Puesta en Marcha

### Requisitos
- Node.js 18+ (o Node.js 20/24)
- Cuenta en [Supabase](https://supabase.com) (o usar demo local con datos preconfigurados)

### 1. Clonar e Instalar Dependencias
```bash
npm install
```

### 2. Configurar Variables de Entorno
Copia `.env.local.example` a `.env.local`:
```bash
cp .env.local.example .env.local
```
Configura:
```env
NEXT_PUBLIC_SUPABASE_URL=https://tu-proyecto.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=tu-anon-key
SUPABASE_SERVICE_ROLE_KEY=tu-service-role-key
OPENAI_API_KEY=sk-... # Opcional: para optimización heurística con IA
NEXT_PUBLIC_APP_DOMAIN=eats.mankerz.xyz
```

### 3. Configurar Base de Datos en Supabase
Ejecuta el script SQL completo ubicado en `supabase/schema.sql` en el SQL Editor de tu proyecto Supabase.
Este script incluye:
- Extensiones UUID.
- Todas las tablas (`businesses`, `branches`, `categories`, `products`, `branch_products`, `orders`, `delivery_routes`, `staff_members`).
- Políticas RLS (Row Level Security).
- Activación de `supabase_realtime` en `orders` y `delivery_routes`.
- Bucket de storage público `products`.
- Semilla de datos con el negocio demo `mankerz-burger`.

### 4. Ejecutar en Desarrollo
```bash
npm run dev
```
La aplicación estará disponible en `http://localhost:3000`.

### 5. Compilar para Producción
```bash
npm run build
npm start
```
Compilación verificada: **0 errores de TypeScript, 100% tipado estricto**.

---

## 🧭 Rutas del Proyecto

| Ruta | Descripción |
| :--- | :--- |
| `/` | Landing page principal del SaaS Mankerz Eats |
| `/login` | Inicio de sesión con accesos rápidos demo (Dueño, Cocina, Cadete) |
| `/signup` | Registro de nuevos negocios gastronómicos (14 días gratis) |
| `/[negocio]` | Tienda pública del restaurante (ej. `/mankerz-burger`) |
| `/[negocio]?mesa=12` | Tienda con mesa bloqueada para salón |
| `/[negocio]/order/[id]` | Tracking de pedido en tiempo real con mapa y paradas múltiples |
| `/[negocio]/admin` | Panel de administración central del dueño |
| `/[negocio]/admin/billing` | Gestión de suscripción y facturación |
| `/[negocio]/staff` | Tablero KDS de cocina y mostrador en tiempo real |
| `/[negocio]/delivery` | Vista de repartidor con optimización de rutas IA |
| `/[negocio]/suspended` | Pantalla de bloqueo por suspensión de servicio |
| `/api/optimize-route` | Route Handler de optimización logística OSRM + OpenAI |
# eat
