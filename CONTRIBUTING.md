# Guía de Contribución — SUPTIX

Gracias por tu interés en mejorar **SUPTIX**. Este documento resume cómo configurar el entorno local, las convenciones del código y las verificaciones requeridas antes de abrir un Pull Request.

---

## 1. Requisitos previos

- **Node.js** 22+ (recomendado 24+ con soporte nativo para `node --test`).
- **npm** 10+.
- Una cuenta y proyecto de **Supabase** (en nube o local con Supabase CLI).

---

## 2. Configuración local

1. Haz fork y clona el repositorio:
   ```bash
   git clone https://github.com/<tu-usuario>/suptix.git
   cd suptix
   ```
2. Instala las dependencias bloqueadas:
   ```bash
   npm ci
   ```
3. Crea `.env.local` a partir de `.env.example`:
   ```bash
   cp .env.example .env.local
   ```
   Completa `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. **Nunca** agregues claves `service_role` o `sb_secret_*` en variables `NEXT_PUBLIC_*`.
4. Aplica las 7 migraciones SQL ubicadas en `supabase/migrations/` en orden numérico (usando `supabase db push` o el SQL Editor de Supabase):
   - `20261221190001_core_schema_and_types.sql`
   - `20261221190002_triggers_audit_rate_limits_and_rls.sql`
   - `20261221190003_private_storage_bucket_and_policies.sql`
   - `20261221190004_team_review_auto_assign.sql`
   - `20261221190005_realtime_notifications.sql`
   - `20261222120001_sla_macros_profile_edit_and_rate_limit_rpc.sql`
   - `20261223143000_harden_rate_limit_security_invoker.sql`
5. Inicia el servidor de desarrollo:
   ```bash
   npm run dev
   ```

---

## 3. Reglas de arquitectura y seguridad

Al proponer cambios, respeta las invariantes del proyecto:

- **Separación de capas**:
  - `src/components/ui/`: componentes reutilizables de interfaz (estructura compatible con shadcn/ui).
  - `src/services/`: acceso a datos exclusivamente mediante el SDK de Supabase JS (sin SQL incrustado en componentes).
  - `src/actions/`: Server Actions con verificación de sesión, autorización por rol, protección CSRF y validación Zod.
  - `supabase/migrations/`: cambios de esquema, triggers y políticas RLS versionados.
- **Estados controlados**: los tickets mantienen exactamente tres estados (`pendiente`, `en_revision`, `completado`), representados siempre con punto circular de color + texto.
- **Seguridad primero**:
  - Toda nueva tabla en `public` debe tener `ENABLE ROW LEVEL SECURITY`, políticas explícitas `TO authenticated` y cero acceso para `anon`.
  - Nunca confíes en `raw_user_meta_data` para decisiones de autorización.
  - Valida toda entrada en cliente y servidor con **Zod**.

---

## 4. Verificaciones obligatorias antes de un PR

Ejecuta y asegura que todos los comandos pasen sin errores ni advertencias:

```bash
npx tsc --noEmit
npm run lint
npm test
npm run test:e2e
npm run build
```

Si modificas políticas RLS, triggers o migraciones, incluye pruebas o evidencia de aislamiento entre roles (`cliente`, `agente`, `supervisor`, `administrador`) y revisa los **Security Advisors** de Supabase.

---

## 5. Flujo de Pull Request

1. Crea una rama descriptiva (`feat/...`, `fix/...`, `security/...`, `docs/...`).
2. Mantén los commits enfocados y claros.
3. Describe en el PR el problema resuelto, los archivos modificados y cómo probaste el cambio (incluye capturas si afecta UI).
