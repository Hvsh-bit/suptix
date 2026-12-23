<div align="center">

<img src="./docs/images/banner.png" alt="SUPTIX — Plataforma Segura de Gestión de Tickets" width="100%" />

<br />
<br />

# SUPTIX

**Plataforma moderna de gestión de tickets con diseño oscuro Glassmorphism, tablero Kanban en tiempo real, control de SLA y seguridad por capas en PostgreSQL.**

<p>
  <a href="https://github.com/Hvsh-bit/suptix/releases/tag/v1.0.0"><img src="https://img.shields.io/badge/Versión-v1.0.0-FF5A00?style=for-the-badge&labelColor=171717" alt="Versión v1.0.0" /></a>
  <a href="https://nextjs.org/"><img src="https://img.shields.io/badge/Next.js-16.5-090909?style=for-the-badge&logo=next.js&logoColor=F2F2F2&labelColor=171717" alt="Next.js 16.5" /></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-5-090909?style=for-the-badge&logo=typescript&logoColor=FF5A00&labelColor=171717" alt="TypeScript 5" /></a>
  <a href="https://tailwindcss.com/"><img src="https://img.shields.io/badge/Tailwind_CSS-4-090909?style=for-the-badge&logo=tailwindcss&logoColor=FF5A00&labelColor=171717" alt="Tailwind CSS 4" /></a>
  <a href="https://supabase.com/"><img src="https://img.shields.io/badge/Supabase-Auth_&_RLS-090909?style=for-the-badge&logo=supabase&logoColor=B7F000&labelColor=171717" alt="Supabase Auth & RLS" /></a>
  <a href="https://playwright.dev/"><img src="https://img.shields.io/badge/Playwright-E2E-090909?style=for-the-badge&logo=playwright&logoColor=B7F000&labelColor=171717" alt="Playwright E2E" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/Licencia-MIT-FF5A00?style=for-the-badge&labelColor=171717" alt="Licencia MIT" /></a>
</p>

<p>
  <a href="#galería-visual">Vistas</a> &nbsp;·&nbsp;
  <a href="#funcionalidades-destacadas">Funcionalidades</a> &nbsp;·&nbsp;
  <a href="#estados-controlados-y-sla">Estados y SLA</a> &nbsp;·&nbsp;
  <a href="#seguridad-y-roles-rbac--rls">Seguridad y RLS</a> &nbsp;·&nbsp;
  <a href="#instalación-rápida">Instalación</a> &nbsp;·&nbsp;
  <a href="#pruebas-y-verificación">Pruebas</a> &nbsp;·&nbsp;
  <a href="#despliegue-en-producción">Producción</a>
</p>

</div>

---

## Vista rápida

**SUPTIX** combina los patrones de accesibilidad y claridad de **Material Design 3** con una estética oscura **Glassmorphism** (`#090909` + acento naranja neón `#FF5A00`) y una arquitectura **Full Stack serverless** sobre **Next.js App Router + Supabase**.

Toda regla de negocio crítica —transiciones de estado, aislamiento de tickets por rol, cálculo de SLA, límites de tasa y trazabilidad— se exige tanto en el servidor (Server Actions + Zod) como directamente en **PostgreSQL mediante Row Level Security (RLS) y triggers**.

---

## Galería Visual

### Tablero Kanban interactivo y flujo de 3 estados

Arrastra tickets o muévelos con teclado entre **`● Pendiente`**, **`● En revisión`** y **`● Completado`**, alterna con la vista de tarjetas, filtra por prioridad o código y recibe alertas instantáneas en la campana en tiempo real.

<p align="center">
  <img src="./docs/images/kanban-board.png" alt="Tablero Kanban de SUPTIX con 3 estados, chips de SLA, sidebar animado y campana de notificaciones" width="100%" />
</p>

### Panel operativo con analítica de tendencias y control de SLA

Monitorea el volumen de tickets creados frente a completados (vista **7 días / 6 semanas**), detecta casos **vencidos** o **por vencer** según prioridad y consulta el porcentaje global de cumplimiento SLA.

<p align="center">
  <img src="./docs/images/dashboard-sla.png" alt="Dashboard de SUPTIX con tarjetas KPI, gráfico de actividad de tickets y panel de Control de SLA" width="100%" />
</p>

### Acceso seguro Glassmorphism y registro con fortaleza de contraseña

<table>
  <tr>
    <td width="50%" align="center">
      <img src="./docs/images/login.png" alt="Pantalla de inicio de sesión Glassmorphism de SUPTIX" width="100%" />
      <br />
      <sub><strong>Inicio de sesión Glassmorphism</strong> — Cookies SSR seguras, verificación de correo y recuperación de contraseña.</sub>
    </td>
    <td width="50%" align="center">
      <img src="./docs/images/register-strength.png" alt="Registro de cliente con indicador de fortaleza de contraseña" width="100%" />
      <br />
      <sub><strong>Registro de clientes</strong> — Medidor visual de 5 segmentos en tiempo real y política de contraseñas robusta.</sub>
    </td>
  </tr>
</table>

---

## Funcionalidades destacadas

<p align="center">
  <img src="./docs/images/features-bento.png" alt="Bento showcase de SUPTIX: notificaciones en tiempo real, adjuntos Drag & Drop con magic bytes, MFA TOTP + Passkeys + RLS, y macros con exportación CSV segura" width="100%" />
</p>

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>Operación de Tickets</h3>
      <ul>
        <li><strong>Tablero Kanban + Vista Tarjetas</strong>: cambio fluido entre vistas, búsqueda instantánea, filtros por prioridad/equipo y drag &amp; drop accesible por teclado.</li>
        <li><strong>Edición controlada</strong>: el solicitante puede ajustar asunto, categoría o prioridad mientras el ticket siga en <code>Pendiente</code>; el equipo operativo puede recategorizar cuando corresponda.</li>
        <li><strong>Macros de respuesta rápida</strong>: plantillas configurables por el equipo con variables dinámicas (<code>{ticket}</code>, <code>{solicitante}</code>) y notas internas invisibles para clientes.</li>
        <li><strong>Adjuntos privados Drag &amp; Drop</strong>: zona de carga múltiple con validación de extensión, tamaño (hasta 10 MB), firma binaria (<em>magic bytes</em>), hash SHA-256 y URLs firmadas de 120 s.</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>Tiempo Real, SLA y Seguridad</h3>
      <ul>
        <li><strong>Notificaciones en tiempo real</strong>: campana con badge animado conectada a <strong>Supabase Realtime</strong> más correo transaccional opcional vía <strong>Resend</strong> (respetando preferencia por usuario).</li>
        <li><strong>Motor de SLA y analítica</strong>: vencimiento automático calculado por prioridad en PostgreSQL, alertas visuales (<em>Vencido / Por vencer</em>) y gráfico de actividad 7d / 6s.</li>
        <li><strong>Exportación CSV protegida</strong>: descarga de tickets y auditoría con UTF-8 BOM, rate limiting distribuido y defensa contra <em>CSV Formula Injection</em>.</li>
        <li><strong>Autenticación reforzada</strong>: MFA <strong>TOTP (AAL2)</strong> obligatorio para roles administrativos, soporte de <strong>Passkeys (WebAuthn)</strong>, rotación de contraseña y registro inmutable en <code>audit_logs</code>.</li>
      </ul>
    </td>
  </tr>
</table>

---

## Estados controlados y SLA

### Identidad visual

| Token | Hex | Aplicación |
| --- | --- | --- |
| Negro base | `#090909` | Fondo principal |
| Gris oscuro | `#171717` | Superficies, tarjetas y paneles |
| Naranja neón | `#FF5A00` | Acciones primarias, foco y estado **En revisión** |
| Blanco hielo | `#F2F2F2` | Tipografía principal |
| Gris secundario | `#777777` | Metadatos y texto auxiliar |

### Máquina de 3 estados (PostgreSQL + Zod + UI)

Cada estado se comunica siempre con **punto circular de color + etiqueta textual** en todas las pantallas:

| Estado | Indicador | Color | Regla de transición controlada |
| --- | :---: | --- | --- |
| **Pendiente** | 🔴 | `#FF3030` | Estado inicial obligatorio de todo ticket nuevo. Avanza a `En revisión` (auto-asigna al revisor si no tenía responsable). |
| **En revisión** | 🟠 | `#FF5A00` | Ticket en atención activa. Puede pasar a `Completado` o volver a `Pendiente`. |
| **Completado** | 🟢 | `#B7F000` | Registra `completed_at`. La reapertura a `En revisión` está restringida exclusivamente a **Supervisor** o **Administrador**. |

> Se bloquea el salto directo `Pendiente → Completado` y cualquier cambio de estado desde el rol `Cliente`, tanto en Server Actions como mediante trigger en base de datos.

### Objetivos automáticos de SLA

| Prioridad | Objetivo SLA | Umbral de alerta *Por vencer* |
| --- | :---: | :---: |
| **Crítica** | `4 h` | `< 1 h` restante |
| **Alta** | `12 h` | `< 3 h` restantes |
| **Media** | `48 h` | `< 12 h` restantes |
| **Baja** | `120 h` | `< 24 h` restantes |

---

## Seguridad y Roles (RBAC + RLS)

Los roles residen en `public.user_profiles` y están protegidos contra auto-escalación por triggers en PostgreSQL (**nunca** se confía en `user_metadata` editable por el cliente).

| Rol | Permisos verificados en Servidor y PostgreSQL RLS |
| --- | --- |
| **Cliente** | Crea tickets, edita los propios solo mientras estén en `Pendiente`, consulta y responde únicamente sus solicitudes (`created_by = auth.uid()`). Nunca ve notas internas ni tickets de terceros. |
| **Agente** | Atiende, responde, usa macros y transiciona tickets asignados, autorizados en `public.ticket_authorizations` o disponibles para revisión dentro de su equipo. |
| **Supervisor** | Supervisa todos los tickets de su equipo (`team_id`), asigna responsables, autoriza colaboradores, gestiona plantillas y puede reabrir tickets completados. |
| **Administrador** | Administra usuarios, roles, equipos operativos, plantillas globales, políticas de MFA obligatorio y auditoría completa de seguridad. |

### Controles de defensa en profundidad

- **Row Level Security (RLS)** activo en todas las tablas expuestas y `REVOKE ALL` para el rol `anon`.
- **Rate Limiting distribuido en PostgreSQL** (`public.consume_rate_limit` con advisory lock y ámbito `auth.uid()`), apto para despliegues serverless multi-instancia.
- **Almacenamiento privado** (`ticket-attachments`) con políticas Storage RLS, inspección de *magic bytes* en servidor y descarga exclusivamente mediante enlaces firmados temporales.
- **Auditoría inmutable** (`public.audit_logs`) protegida contra `UPDATE` y `DELETE` incluso para usuarios privilegiados de la aplicación.
- **Cabeceras de seguridad** (`CSP`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`), monitoreo opcional con **Sentry**, **Dependabot** y workflow CI en `.github/workflows/security-ci.yml`.

---

## Stack Tecnológico y Estructura

| Capa | Tecnología |
| --- | --- |
| Framework & Runtime | Next.js `16.5` (App Router, Server Components & Server Actions) + React `19.3` |
| Lenguaje & Validación | TypeScript `5` (`strict: true`) + Zod `4` |
| Estilos & Animación | Tailwind CSS `4` + Framer Motion `15` + Lucide Icons |
| Backend-as-a-Service | Supabase Auth (`@supabase/ssr`), PostgreSQL `17` (RLS, Triggers, RPC, Realtime) y Storage privado |
| Correo & Observabilidad | Resend (opcional) + Sentry (`@sentry/nextjs`, opcional) |
| Testing & CI | `node:test` (pruebas unitarias y de seguridad) + Playwright E2E + GitHub Actions |

```text
suptix/
├── docs/images/                  # Banner y capturas visuales para documentación
├── e2e/                          # Suite end-to-end con Playwright (suptix.spec.ts)
├── public/icons/                 # Iconos PWA y logotipo vectorial de SUPTIX
├── src/
│   ├── app/                      # Rutas App Router, APIs (/api/health, /api/export), robots y favicons
│   ├── components/               # Componentes de dominio (auth, layout, tickets, admin) y primitivos UI
│   ├── lib/                      # Clientes Supabase SSR, versión, validación Zod, SLA, CSV seguro y rate limiting
│   ├── services/                 # Servicios de dominio (tickets, administración, correo transaccional)
│   └── tests/                    # Pruebas unitarias de seguridad, estados, SLA y CSV
└── supabase/migrations/          # 7 migraciones SQL reproducibles (esquema, RLS, storage, realtime, SLA)
```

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

## Pruebas y verificación

```bash
npx tsc --noEmit     # Verificación estricta de tipos TypeScript
npm run lint         # Reglas ESLint (Next.js + React 19)
npm test             # 20 pruebas unitarias (estados, SLA, CSV, archivos y seguridad)
npm run test:e2e     # 5 pruebas end-to-end con Playwright (UI, auth y guardias API)
npm run build        # Compilación completa de producción
```

---

## Despliegue en producción

<details>
<summary><strong>Ver lista de verificación recomendada en Supabase y GitHub</strong></summary>

<br />

1. **Authentication → URL Configuration (Supabase)**:
   - Define `Site URL` con tu dominio HTTPS de producción (ej. `https://tickets.tudominio.cl`).
   - Agrega `https://tickets.tudominio.cl/auth/confirm` en **Redirect URLs** (deja `http://localhost:3000/auth/confirm` solo para desarrollo).
2. **Authentication → Email Templates**:
   - **Confirm signup**: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email`
   - **Reset password**: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/actualizar-clave`
3. **Promoción del primer Administrador** (ejecutar una única vez en el SQL Editor tras registrarte en `/login`):
   ```sql
   update public.user_profiles
      set role = 'administrador',
          require_mfa = true
    where email = 'admin@tu-dominio.com';
   ```
   Luego inicia sesión y activa de inmediato **MFA TOTP** en `/seguridad`.
4. **Respaldos y recuperación**:
   - Habilita **Daily Backups** y **Point-in-Time Recovery (PITR)** en *Database → Backups*.
5. **Seguridad en GitHub**:
   - Activa **Secret Scanning** y **Push Protection** en `Settings → Code security`. El repositorio ya incluye [`.github/dependabot.yml`](./.github/dependabot.yml) y [`.github/workflows/security-ci.yml`](./.github/workflows/security-ci.yml).

</details>

---

## Open Source, Comunidad y Créditos

| Documento | Descripción |
| --- | --- |
| [CHANGELOG.md](./CHANGELOG.md) | Historial de versiones y novedades (`v1.0.0`) |
| [LICENSE](./LICENSE) | Licencia **MIT** — libre uso, modificación y distribución |
| [SECURITY.md](./SECURITY.md) | Proceso de divulgación responsable de vulnerabilidades |
| [CONTRIBUTING.md](./CONTRIBUTING.md) | Guía para colaborar, abrir issues y enviar Pull Requests |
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
  <sub>Construido con enfoque en seguridad real, diseño limpio y experiencia de usuario.</sub>
</div>
