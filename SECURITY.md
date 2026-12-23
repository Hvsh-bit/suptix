# Política de Seguridad — SUPTIX

La seguridad de los datos y el aislamiento entre usuarios y roles son pilares centrales de **SUPTIX**. Agradecemos a la comunidad y a investigadores de seguridad por reportar vulnerabilidades de manera responsable.

---

## Versiones soportadas

| Versión / Rama | Soporte de seguridad |
| --- | --- |
| `main` (última versión) | Soportada |
| Versiones anteriores | Sin soporte |

---

## Cómo reportar una vulnerabilidad

**Por favor, no abras un Issue público en GitHub para reportar fallos de seguridad.**

Utiliza uno de los siguientes canales privados:

1. **GitHub Security Advisories** (recomendado): desde la pestaña **Security → Advisories → Report a vulnerability** del repositorio.
2. **Contacto privado del mantenedor**: reemplaza este correo antes de publicar (`seguridad@tudominio.cl`).

### Qué incluir en tu reporte
- Descripción clara de la vulnerabilidad y su impacto potencial.
- Pasos reproducibles o prueba de concepto (PoC).
- Rol involucrado (`cliente`, `agente`, `supervisor`, `administrador` o usuario no autenticado).
- Si aplica, archivo, endpoint, política RLS o trigger afectado.

---

## Alcance prioritario

Nos interesan especialmente reportes relacionados con:

- **Control de acceso (BOLA / IDOR / escalación de privilegios)**: acceso indebido a tickets, perfiles, comentarios internos o registros de auditoría entre usuarios, roles o equipos.
- **Autenticación y sesiones**: omisión de verificación MFA TOTP (`aal2`), fijación o fuga de sesiones SSR, recuperación de contraseña o CSRF.
- **Almacenamiento privado (`ticket-attachments`)**: carga de archivos maliciosos que evadan la validación de firmas binarias, o acceso a archivos sin URL firmada válida.
- **Integridad de auditoría**: cualquier mecanismo que permita alterar o eliminar entradas en `public.audit_logs`.

---

## Compromiso de respuesta

- **Acuse de recibo**: dentro de 48 horas hábiles.
- **Evaluación inicial y severidad**: dentro de 5 días hábiles.
- **Corrección y divulgación coordinada**: trabajaremos contigo para validar el parche antes de publicar detalles.

---

## Buenas prácticas para despliegues propios (Self-Hosting)

- Mantén `.env.local` y cualquier clave secreta fuera del repositorio.
- Activa **GitHub Secret Scanning**, **Push Protection** y **Dependabot** en tu fork o repositorio privado.
- Exige **MFA TOTP** en todas las cuentas de `supervisor` y `administrador`.
- Mantén activados los respaldos automáticos diarios (y PITR en producción) en Supabase.
