<div align="center">

<img src="./docs/images/banner.png" alt="SUPTIX — Plataforma moderna de gestión de tickets y mesa de ayuda" width="100%" />

<br />
<br />

# SUPTIX

**Plataforma open-source de gestión de tickets y mesa de ayuda para equipos modernos: tablero Kanban en tiempo real, motor automático de SLA, macros de respuesta y analítica operativa.**

<p>
  <a href="https://github.com/Hvsh-bit/suptix/releases/tag/v1.0.0"><img src="https://img.shields.io/badge/Versión-v1.0.0-FF5A00?style=for-the-badge&labelColor=171717" alt="Versión v1.0.0" /></a>
  <a href="https://nextjs.org/"><img src="https://img.shields.io/badge/Next.js-16.5-090909?style=for-the-badge&logo=next.js&logoColor=F2F2F2&labelColor=171717" alt="Next.js 16.5" /></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-5-090909?style=for-the-badge&logo=typescript&logoColor=FF5A00&labelColor=171717" alt="TypeScript 5" /></a>
  <a href="https://tailwindcss.com/"><img src="https://img.shields.io/badge/Tailwind_CSS-4-090909?style=for-the-badge&logo=tailwindcss&logoColor=FF5A00&labelColor=171717" alt="Tailwind CSS 4" /></a>
  <a href="https://supabase.com/"><img src="https://img.shields.io/badge/Supabase-Postgres_&_Realtime-090909?style=for-the-badge&logo=supabase&logoColor=B7F000&labelColor=171717" alt="Supabase Postgres & Realtime" /></a>
  <a href="https://playwright.dev/"><img src="https://img.shields.io/badge/Playwright-6_E2E-090909?style=for-the-badge&logo=playwright&logoColor=B7F000&labelColor=171717" alt="Playwright E2E" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/Licencia-MIT-FF5A00?style=for-the-badge&labelColor=171717" alt="Licencia MIT" /></a>
</p>

<p>
  <a href="#por-qué-suptix">Por qué SUPTIX</a> &nbsp;·&nbsp;
  <a href="#galería-visual">Vistas</a> &nbsp;·&nbsp;
  <a href="#experiencia-por-rol">Roles</a> &nbsp;·&nbsp;
  <a href="#flujo-de-tickets-y-motor-de-sla">Flujo y SLA</a> &nbsp;·&nbsp;
  <a href="#arquitectura-y-stack">Arquitectura</a> &nbsp;·&nbsp;
  <a href="#diseño-uiux-y-accesibilidad">UI/UX</a> &nbsp;·&nbsp;
  <a href="#instalación-rápida">Instalación</a> &nbsp;·&nbsp;
  <a href="#pruebas-y-calidad">Pruebas</a>
</p>

</div>

---

## Por qué SUPTIX

Muchos equipos de soporte y operaciones siguen coordinando incidencias entre correos dispersos, hojas de cálculo y chats informales: los clientes no saben en qué estado está su solicitud, los tickets urgentes se vencen sin aviso y los supervisores carecen de métricas confiables.

**SUPTIX** resuelve este ciclo completo en una aplicación web rápida, limpia y lista para producción —sin necesidad de mantener un backend independiente— uniendo:

- **Claridad operativa desde el primer vistazo**: un flujo estricto de 3 estados (`Pendiente`, `En revisión`, `Completado`) en tablero Kanban o vista de tarjetas.
- **Velocidad para el equipo de soporte**: auto-asignación al tomar un caso, macros de respuesta con variables dinámicas, notas internas y carga Drag & Drop de evidencias.
- **Visibilidad en tiempo real**: alertas instantáneas en la campana, correo transaccional opcional, tendencias de actividad y radar automático de cumplimiento SLA.
- **Arquitectura confiable por defecto**: tipado estricto de extremo a extremo, validaciones compartidas, trazabilidad completa y aislamiento por rol en PostgreSQL.

---

## Galería Visual

### Tablero Kanban interactivo y gestión diaria

Arrastra tickets con el mouse o muévelos mediante teclado entre **`● Pendiente`**, **`● En revisión`** y **`● Completado`**, alterna con la vista de tarjetas, busca por código (`TK-0001`) o asunto, filtra por prioridad y exporta reportes en un clic.

<p align="center">
  <img src="./docs/images/kanban-board.png" alt="Tablero Kanban de SUPTIX con 3 estados, chips de SLA, sidebar animado y campana de notificaciones" width="100%" />
</p>

### Panel operativo con analítica y control de SLA

Visualiza el volumen de solicitudes creadas frente a completadas (**7 días / 6 semanas**), identifica tickets sin responsable y anticipa vencimientos con métricas en vivo de cumplimiento SLA.

<p align="center">
  <img src="./docs/images/dashboard-sla.png" alt="Dashboard de SUPTIX con tarjetas KPI, gráfico de actividad de tickets y panel de Control de SLA" width="100%" />
</p>

### Portal de acceso y registro guiado

<table>
  <tr>
    <td width="50%" align="center">
      <img src="./docs/images/login.png" alt="Pantalla de inicio de sesión Glassmorphism de SUPTIX" width="100%" />
      <br />
      <sub><strong>Inicio de sesión Glassmorphism</strong> — Experiencia limpia con verificación de correo y recuperación de acceso.</sub>
    </td>
    <td width="50%" align="center">
      <img src="./docs/images/register-strength.png" alt="Registro de cliente con indicador de fortaleza de contraseña" width="100%" />
      <br />
      <sub><strong>Registro de clientes</strong> — Retroalimentación instantánea con medidor de fortaleza de 5 niveles.</sub>
    </td>
  </tr>
</table>

---

## Capacidades principales

<p align="center">
  <img src="./docs/images/features-bento.png" alt="Bento showcase de SUPTIX: notificaciones en tiempo real, adjuntos Drag & Drop, seguridad MFA/RLS y macros con exportación CSV" width="100%" />
</p>

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>Gestión y flujo de tickets</h3>
      <ul>
        <li><strong>Kanban + Vista Tarjetas</strong>: alternancia inmediata sin perder filtros, búsqueda por código o texto y soporte completo de teclado.</li>
        <li><strong>Auto-asignación inteligente</strong>: al mover un ticket sin dueño a <code>En revisión</code>, se asigna automáticamente al integrante que lo toma.</li>
        <li><strong>Edición controlada</strong>: los clientes pueden corregir asunto, categoría o descripción mientras el ticket siga en <code>Pendiente</code>.</li>
        <li><strong>Historial auditable</strong>: línea de tiempo completa con creación, ediciones, cambios de estado, asignaciones y cierre.</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>Productividad del equipo</h3>
      <ul>
        <li><strong>Macros de respuesta rápida</strong>: biblioteca administrable de plantillas con sustitución automática de <code>{ticket}</code> y <code>{solicitante}</code>.</li>
        <li><strong>Notas internas privadas</strong>: coordinación técnica dentro del hilo del ticket sin visibilidad ni notificaciones hacia el cliente.</li>
        <li><strong>Adjuntos Drag &amp; Drop</strong>: carga múltiple en creación y seguimiento con validación de formato, peso (hasta 10 MB) y descarga temporal segura.</li>
        <li><strong>Exportación CSV lista para Excel</strong>: reportes de tickets y actividad en UTF-8 con protección ante fórmulas maliciosas.</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>Tiempo real, SLA y analítica</h3>
      <ul>
        <li><strong>Campana de notificaciones en vivo</strong>: contador animado conectado a <strong>Supabase Realtime</strong> sin recargar la página.</li>
        <li><strong>Correo transaccional opcional</strong>: integración lista con <strong>Resend</strong> respetando la preferencia de correo de cada usuario.</li>
        <li><strong>Cálculo automático de SLA</strong>: fecha límite asignada según prioridad en PostgreSQL con alertas visuales (<em>Por vencer</em> / <em>Vencido</em>).</li>
        <li><strong>Gráfico de tendencias</strong>: comparación interactiva de tickets creados vs. resueltos por ventana de 7 días o 6 semanas.</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>Operación confiable y escalable</h3>
      <ul>
        <li><strong>Serverless de principio a fin</strong>: Server Components + Server Actions sin backend separado que administrar.</li>
        <li><strong>Observabilidad lista</strong>: endpoint <code>GET /api/health</code>, límites de error por vista (<code>error.tsx</code>) e integración opcional con <strong>Sentry</strong>.</li>
        <li><strong>Identidad y PWA</strong>: favicons vectoriales, manifiesto web, <code>robots.txt</code> y tarjetas OpenGraph / Twitter integradas.</li>
        <li><strong>Seguridad en profundidad</strong>: RBAC + PostgreSQL RLS, MFA TOTP, Passkeys (WebAuthn) y rate limiting distribuido.</li>
      </ul>
    </td>
  </tr>
</table>

---

## Experiencia por rol

SUPTIX adapta navegación, acciones y visibilidad al trabajo real de cada perfil dentro de la organización:

| Rol | Qué puede hacer en su día a día |
| --- | --- |
| **Cliente** | Crear solicitudes con evidencias adjuntas, editar detalles mientras el ticket esté en `Pendiente`, responder al equipo y recibir notificaciones en tiempo real solo de sus propios casos. |
| **Agente** | Trabajar desde el tablero Kanban, tomar tickets disponibles de su equipo, responder con macros rápidas, registrar notas internas y avanzar el caso hasta `Completado`. |
| **Supervisor** | Monitorear el cumplimiento SLA y la carga de su equipo, reasignar responsables, autorizar colaboradores en casos complejos, gestionar plantillas y reabrir tickets cerrados cuando corresponda. |
| **Administrador** | Gestionar usuarios, roles y equipos operativos, administrar macros globales, definir políticas de verificación en dos pasos y consultar/exportar la trazabilidad global. |

---

## Flujo de tickets y motor de SLA

### Máquina de 3 estados controlados

Para evitar ambigüedades, todo ticket recorre exactamente **tres estados** consistentes entre base de datos, validación y UI (siempre mostrados con **punto de color + etiqueta**):

| Estado | Indicador | Color | Comportamiento del flujo |
| --- | :---: | --- | --- |
| **Pendiente** | 🔴 | `#FF3030` | Estado inicial obligatorio. Avanza a `En revisión` (auto-asignando al revisor si estaba libre). |
| **En revisión** | 🟠 | `#FF5A00` | Atención activa del equipo. Puede finalizarse como `Completado` o devolverse a `Pendiente`. |
| **Completado** | 🟢 | `#B7F000` | Registra `completed_at`. Solo un **Supervisor** o **Administrador** puede reabrirlo a `En revisión`. |

> El salto directo `Pendiente → Completado` está bloqueado tanto en la aplicación como mediante trigger en PostgreSQL para asegurar revisión efectiva antes del cierre.

### Objetivos automáticos de SLA por prioridad

| Prioridad | Tiempo objetivo | Alerta *Por vencer* |
| --- | :---: | :---: |
| **Crítica** | `4 h` | `< 1 h` restante |
| **Alta** | `12 h` | `< 3 h` restantes |
| **Media** | `48 h` | `< 12 h` restantes |
| **Baja** | `120 h` | `< 24 h` restantes |

---

## Arquitectura y Stack

```mermaid
flowchart LR
  subgraph Client["Navegador · Next.js App Router + React 19"]
    UI["UI Glassmorphism & MD3\n(Kanban, Dashboard, Dropzone, Bell)"]
    RT["Suscripción Supabase Realtime"]
  end

  subgraph Server["Capa Servidor · Next.js 16 (Serverless)"]
    PX["Proxy SSR\n(Sesión, AAL2, Rutas)"]
    SA["Server Actions & Route Handlers\n(Zod, CSRF, CSV, /api/health)"]
    EM["Email & Monitoring\n(Resend + Sentry opcionales)"]
  end

  subgraph Data["Supabase Platform"]
    AU["Supabase Auth\n(Email, TOTP, Passkeys)"]
    DB["PostgreSQL 17\n(Tablas, Triggers, SLA, RLS, RPC)"]
    ST["Private Storage\n(ticket-attachments · URLs 120s)"]
  end

  UI --> PX --> SA
  SA --> AU
  SA --> DB
  SA --> ST
  SA -.-> EM
  DB -- "Eventos en vivo" --> RT --> UI
```

### Stack tecnológico

| Capa | Tecnología |
| --- | --- |
| Framework & UI | Next.js `16.5` (App Router, Server Components & Server Actions), React `19.3`, Tailwind CSS `4`, Framer Motion `15`, Lucide |
| Tipado & Validación | TypeScript `5` (`strict: true`) + Zod `4` |
| Datos, Auth & Realtime | Supabase (`@supabase/ssr`, PostgreSQL `17`, Realtime, Storage privado) |
| Integraciones opcionales | Resend (correo transaccional) y Sentry (`@sentry/nextjs`) |
| Calidad & CI | `node:test` (unitarias), Playwright (E2E), ESLint, Dependabot y GitHub Actions |

### Estructura del proyecto

```text
suptix/
├── docs/images/                  # Banner y capturas estudio para documentación
├── e2e/                          # Suite end-to-end con Playwright (suptix.spec.ts)
├── public/icons/                 # Iconos PWA y logotipo vectorial de SUPTIX
├── src/
│   ├── actions/                  # Server Actions (autenticación, tickets, notificaciones, admin)
│   ├── app/                      # Rutas App Router, APIs (/api/health, /api/export), error boundaries y SEO
│   ├── components/               # Componentes de dominio (auth, layout, tickets, admin, security) y UI base
│   ├── lib/                      # Clientes Supabase SSR, versión, esquemas Zod, SLA, CSV y rate limiting
│   ├── services/                 # Servicios de dominio desacoplados (tickets, adjuntos, admin, correos)
│   └── tests/                    # Pruebas unitarias de dominio y seguridad
└── supabase/migrations/          # 7 migraciones SQL reproducibles (esquema, RLS, storage, realtime, SLA)
```

---

## Diseño UI/UX y accesibilidad

La interfaz toma como guía los patrones de usabilidad de **Material Design 3** (jerarquía tipográfica, tarjetas, chips, diálogos de confirmación, snackbars, navegación lateral y skeletons de carga) adaptados a una identidad visual oscura con **Glassmorphism**:

| Token | Hex | Uso principal |
| --- | --- | --- |
| Negro base | `#090909` | Lienzo principal |
| Gris superficie | `#171717` | Tarjetas, paneles y modales |
| Naranja neón | `#FF5A00` | Acciones primarias, foco y estado **En revisión** |
| Blanco hielo | `#F2F2F2` | Texto de alto contraste |
| Gris secundario | `#777777` | Metadatos y subtítulos |

**Decisiones clave de experiencia de usuario:**
- **Accesible por diseño**: los estados nunca dependen solo del color (punto + texto), el tablero Kanban soporta movimiento con teclado y los modales respetan foco y `Escape`.
- **Responsive real**: diseño adaptable de móvil (`390px`) a escritorio con barra lateral colapsable animada.
- **Carga sin saltos**: *skeletons* dedicados por ruta (`/dashboard`, `/tickets`, `/tickets/[id]`, `/admin`, `/seguridad`) y recuperación elegante ante errores mediante `error.tsx`.

---

## Seguridad y gobierno de datos

Además de la experiencia de producto, SUPTIX incorpora defensa en profundidad desde la base de datos hasta las cabeceras HTTP (consulta el detalle completo en [SECURITY.md](./SECURITY.md)):

- **Aislamiento real en PostgreSQL**: Row Level Security (RLS) activo en todas las tablas, roles gestionados en `public.user_profiles` con triggers anti-escalación y cero acceso para `anon`.
- **Autenticación moderna**: sesiones SSR por cookies seguras, verificación de correo, **MFA TOTP (AAL2)** y soporte de **Passkeys (WebAuthn)**.
- **Adjuntos y límites blindados**: bucket privado con validación de *magic bytes* + SHA-256 + URLs firmadas (120 s), auditoría inmutable (`audit_logs`) y rate limiting distribuido en PostgreSQL (`SECURITY INVOKER` + RLS).
- **Cabeceras y CI**: CSP estricto, HSTS, `X-Frame-Options: DENY`, protección CSRF *same-origin*, escaneo de secretos en CI y Dependabot.

---

## Instalación rápida

### 1. Clonar e instalar dependencias

```bash
git clone https://github.com/Hvsh-bit/suptix.git
cd suptix
npm ci
```

### 2. Configurar variables de entorno

Copia `.env.example` a `.env.local` y completa tus credenciales públicas de Supabase:

```bash
cp .env.example .env.local
```

```env
NEXT_PUBLIC_SUPABASE_URL=https://<tu-project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_<tu-clave-publicable>
NEXT_PUBLIC_APP_URL=http://localhost:3000

# Opcional — Monitoreo de errores con Sentry
NEXT_PUBLIC_SENTRY_DSN=
SENTRY_DSN=

# Opcional — Envío real de correos transaccionales con Resend
RESEND_API_KEY=
EMAIL_FROM="SUPTIX <notificaciones@tu-dominio.com>"
```

> **Importante:** Nunca coloques `service_role` ni claves `sb_secret_*` en variables `NEXT_PUBLIC_*` ni subas `.env.local` al repositorio.

### 3. Aplicar migraciones en Supabase

Ejecuta en orden las 7 migraciones ubicadas en [`supabase/migrations/`](./supabase/migrations/):

1. `20261221190001_core_schema_and_types.sql` — Tablas base, enums e índices.
2. `20261221190002_triggers_audit_rate_limits_and_rls.sql` — Helpers `private.*`, triggers anti-escalación, `audit_logs` y políticas RLS.
3. `20261221190003_private_storage_bucket_and_policies.sql` — Bucket privado `ticket-attachments` y Storage RLS.
4. `20261221190004_team_review_auto_assign.sql` — Visibilidad por equipo y auto-asignación al pasar a `En revisión`.
5. `20261221190005_realtime_notifications.sql` — Tabla `notifications`, triggers seguros y publicación en Supabase Realtime.
6. `20261222120001_sla_macros_profile_edit_and_rate_limit_rpc.sql` — Motor de SLA, edición controlada, macros `response_templates` y RPC distribuida `consume_rate_limit`.
7. `20261223143000_harden_rate_limit_security_invoker.sql` — Endurecimiento de `consume_rate_limit` a `SECURITY INVOKER` con RLS estricto e índice compuesto en `private.rate_limit_events`.

### 4. Iniciar en desarrollo

```bash
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000) en tu navegador.

---

## Pruebas y calidad

```bash
npx tsc --noEmit     # Verificación estricta de tipos TypeScript
npm run lint         # Reglas ESLint (Next.js + React 19)
npm test             # 20 pruebas unitarias (estados, SLA, CSV, archivos, correos y seguridad)
npm run test:e2e     # 6 pruebas end-to-end con Playwright (UI, auth, /api/health, robots y guardias API)
npm run build        # Compilación completa de producción
```

---

## Despliegue en producción

<details>
<summary><strong>Ver lista de verificación recomendada para producción (Supabase, Hosting y GitHub)</strong></summary>

<br />

1. **Variables de entorno por ambiente**:
   - Configura `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` y `NEXT_PUBLIC_APP_URL` apuntando a tu dominio HTTPS de producción.
2. **Authentication → URL Configuration (Supabase)**:
   - Define `Site URL` con tu dominio HTTPS de producción (ej. `https://tickets.tudominio.cl`).
   - Agrega `https://tickets.tudominio.cl/auth/confirm` en **Redirect URLs** (deja `http://localhost:3000/auth/confirm` solo para desarrollo).
3. **Authentication → Email Templates**:
   - **Confirm signup**: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email`
   - **Reset password**: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/actualizar-clave`
4. **Promoción del primer Administrador** (ejecutar una única vez en el SQL Editor tras registrarte en `/login`):
   ```sql
   update public.user_profiles
      set role = 'administrador',
          require_mfa = true
    where email = 'admin@tu-dominio.com';
   ```
   Luego inicia sesión y activa **MFA TOTP** en `/seguridad`.
5. **Respaldos y seguridad operacional**:
   - Habilita **Daily Backups**, **Point-in-Time Recovery (PITR)** y **Leaked Password Protection** en Supabase.
   - Mantén activos **Secret Scanning**, **Push Protection**, **Dependabot** y el workflow [`.github/workflows/security-ci.yml`](./.github/workflows/security-ci.yml).

</details>

---

## Open Source, Comunidad y Créditos

| Documento | Descripción |
| --- | --- |
| [CHANGELOG.md](./CHANGELOG.md) | Historial de versiones y novedades (`v1.0.0`) |
| [LICENSE](./LICENSE) | Licencia **MIT** — libre uso, modificación y distribución |
| [CONTRIBUTING.md](./CONTRIBUTING.md) | Guía para colaborar, abrir issues y enviar Pull Requests |
| [SECURITY.md](./SECURITY.md) | Política de seguridad y divulgación responsable |
| [CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md) | Estándares de convivencia de la comunidad |

<details>
<summary><strong>Reconocimientos de patrones UI adaptados (21st.dev y Origin UI)</strong></summary>

<br />

Los componentes base en `src/components/ui/` fueron adaptados al sistema de diseño oscuro, accesible y en español de **SUPTIX** a partir de los siguientes patrones comunitarios:

- **Kanban Mini Board** (`@emiralbayrak038` / 21st.dev)
- **File Upload Dropzone** (`@emiralbayrak038` / 21st.dev)
- **Notification Bell** (`@xevrion` / 21st.dev)
- **Popover Morph** (`@my` / 21st.dev)
- **Activity Dropdown** (`@gamma_ui` / 21st.dev)
- **Revenue / Trend Chart** (`@hasral` / 21st.dev)
- **Animated Sidebar** (`@sarmaasis` / 21st.dev)
- **Back Button** (`@ozantekin` / 21st.dev)
- **Search Field** (`@vllnt` / VLLNT UI — MIT)
- **Glow Card Grid** (`@ncdai` / 21st.dev)
- **Glide Pill Tabs** (`@henriquegpb` / 21st.dev)
- **Password Strength Indicator** (Origin UI / shadcn)

</details>

---

<div align="center">
  <sub><strong>SUPTIX</strong> · Mesa de ayuda moderna, rápida y transparente · Licencia MIT</sub>
</div>
