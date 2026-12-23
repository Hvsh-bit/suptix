# Changelog

Todos los cambios relevantes de **SUPTIX** se documentan en este archivo siguiendo el formato [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y [Versionado Semántico (SemVer)](https://semver.org/lang/es/).

## [1.0.0] — 2026-12-23

### Agregado
- **Autenticación y seguridad SSR**: inicio de sesión, registro de clientes con medidor de fortaleza de contraseña, verificación de correo, recuperación/rotación de clave, MFA **TOTP (AAL2)** obligatorio para roles administrativos y soporte de **Passkeys (WebAuthn)**.
- **Sistema de tickets con 3 estados controlados**: máquina de estados en PostgreSQL, Zod y UI (`● Pendiente` `#FF3030`, `● En revisión` `#FF5A00`, `● Completado` `#B7F000`) con auto-asignación por equipo y auditoría inmutable (`audit_logs`).
- **Tablero Kanban interactivo + Vista Tarjetas**: cambio entre vistas, drag & drop accesible por teclado, búsqueda en tiempo real y filtros por prioridad/equipo.
- **Motor de SLA y analítica operativa**: vencimiento automático por prioridad (`4h`, `12h`, `48h`, `120h`), alertas visuales (*Vencido / Por vencer*) y gráfico de tendencias (`7 días / 6 semanas`).
- **Notificaciones en tiempo real + correo transaccional**: campana conectada a **Supabase Realtime** (sin filtrar notas internas a clientes) y envío opcional con **Resend**.
- **Adjuntos privados Drag & Drop**: bucket privado `ticket-attachments` con inspección de firmas binarias (*magic bytes*), hash SHA-256 y URLs firmadas con vencimiento de 120 s.
- **Edición controlada, macros y exportación CSV**: edición de tickets según rol/estado, plantillas de respuesta (`{ticket}`, `{solicitante}`), exportación CSV protegida contra *Formula Injection* y rate limiting distribuido en PostgreSQL (`consume_rate_limit`).
- **Observabilidad, identidad y calidad**: endpoint `GET /api/health`, límite de errores de plataforma (`error.tsx`), `robots.ts`, iconografía/PWA/OpenGraph de SUPTIX, 6 migraciones SQL reproducibles, 20 pruebas unitarias (`node:test`), 5 pruebas E2E (`Playwright`) y CI de seguridad en GitHub Actions.
