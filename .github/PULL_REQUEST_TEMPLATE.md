## Resumen
Describe brevemente el objetivo del cambio y el issue relacionado (`Closes #...`).

## Tipo de cambio
- [ ] Nueva funcionalidad (`feat`)
- [ ] Corrección de error (`fix`)
- [ ] Seguridad / RLS (`security`)
- [ ] Documentación / CI (`docs` / `chore`)

## Lista de verificación
- [ ] `npx tsc --noEmit` pasa sin errores
- [ ] `npm run lint` pasa sin advertencias ni errores
- [ ] `npm test` (unitarias y de seguridad) pasa en verde
- [ ] `npm run test:e2e` pasa en verde (si aplica a UI o rutas)
- [ ] No se expusieron secretos, claves privadas ni `service_role`
- [ ] Si se modificó el esquema, se incluyó migración SQL en `supabase/migrations/` con RLS activo
