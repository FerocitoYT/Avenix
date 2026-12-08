# Cierre de versión — Avenix / Axyon Control

La compilación de referencia (65db5e4) pasó en GitHub Actions. Esto no sustituye las pruebas funcionales. Marcar los siguientes controles únicamente con evidencia de un entorno de pruebas o producción autorizado.

## Preparación
- [ ] Confirmar dominio, proveedor de hosting y nomenclatura comercial vigente.
- [ ] Verificar variables de entorno contra .env.example; no copiar valores de ejemplo ni exponer secretos.
- [ ] Confirmar copia de seguridad y restauración en una base aislada antes de cambios de esquema; revisar historial de migraciones y esquema efectivo.
- [ ] Ejecutar npm ci, npm run build y revisar los resultados del audit de CI (actualmente informativo).

## Seguridad y acceso
- [ ] Registro, verificación de correo, inicio y cierre de sesión; OAuth de Discord y recuperación de 2FA.
- [ ] Probar con dos clientes diferentes que no puedan acceder a datos, bots, pedidos, facturas o tickets ajenos.
- [ ] Comprobar roles CLIENT, EMPLOYEE y ADMIN; revocación de sesión y acceso a rutas protegidas.
- [ ] Activar Turnstile y 2FA obligatorio para staff solo siguiendo docs/security-operations.md.

## Pagos y servicios
- [ ] Probar en sandbox los proveedores habilitados, pago correcto, cancelación, fallo, webhook repetido y conciliación sin duplicar licencias.
- [ ] Comprobar importes, moneda, impuestos, facturas y permisos de descarga.
- [ ] Validar conexión real con el servicio de bots, control de instancias y aislamiento entre clientes.
- [ ] Probar tickets, chat, correo transaccional y tareas cron autenticadas.
- [ ] Verificar /status; bots y pagos no deben anunciarse operativos sin sondas reales.

## Publicación
- [ ] Revisar textos legales, datos fiscales y enlaces comerciales con el titular.
- [ ] Revisar navegación móvil, accesibilidad y errores de consola.
- [ ] Confirmar despliegue, monitorización y procedimiento de reversión.
- [ ] Registrar fecha, commit, entorno y resultado de cada prueba. No declarar producción validada con controles críticos pendientes.

Referencias: [Seguridad](security-operations.md), [Creem](creem-integration.md), [Correo](transactional-email.md).
