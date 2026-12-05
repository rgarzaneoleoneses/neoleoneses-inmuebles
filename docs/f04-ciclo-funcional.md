# F04 · Ciclo funcional del anuncio (candidato)

Base: PR #8 F01–F03. Diseño aprobado en PR #11 y tablero #7. Datos de la vista portable son ficticios.

## Recorrido revisable

Abrir `portal/preview.html` en móvil o escritorio. En **Mi cuenta**, entrar con `f04@example.invalid` y el código ficticio `12345678`: hay una renta en D−7 con aviso visible y una venta vencida en D+91 que se presenta pausada. Los ejemplos son locales y no remiten correo. En otra cuenta ficticia se puede completar perfil y crear un anuncio. Tras vista previa y publicación, **Mis inmuebles** ofrece Pausar, Confirmar disponibilidad, Vendido/Rentado y Retirar. Pausado permite **Reconfirmar y publicar**. Cerrar o retirar oculta la ficha y bloquea nuevos contactos; la URL no se reasigna. La vista de otra cuenta no muestra estos controles para el anuncio ajeno.

La fecha de confirmación se calcula con el calendario de Monterrey. Renta solicita reconfirmación en D+30, avisa en D+23 y deja de ser visible en D+31; venta, en D+90, avisa en D+83 y se pausa en D+91. El aviso aparece en **Mis inmuebles** desde D−7 hasta D+30/D+90, aunque el proceso programable aún no haya corrido. Catálogo, ficha, fotos y creación de lead aplican el corte en servidor incluso si todavía no se ha ejecutado el proceso. El panel del anunciante presenta el estado efectivo **pausado** al vencer. Para republicar se exige de nuevo perfil verificado, datos, precio y foto.

## Servidor y despliegue

La operación `transition` exige sesión, cuenta propietaria, revisión vigente y acción permitida. Las transiciones terminales `vendido`, `rentado` y `retirado` no se reabren en este candidato; una regla futura de reapertura requiere decisión de Dirección. Cada nueva publicación/reconfirmación crea un identificador de ciclo. `runF04Maintenance` procesa lotes con bloqueo de fila y `SKIP LOCKED`: registra un aviso único por `(anuncio,ciclo)` para el correo de la cuenta y cambia físicamente a `pausado` los anuncios vencidos. Repetir el lote no duplica avisos ni altera anuncios ya reconfirmados o cerrados. La operación GET `f04Maintain` está protegida por `CRON_SECRET`; no se añadió a `vercel.json` y no se programó en ningún entorno.

`deliverF04Reminders` queda separado del proceso y **no se invoca desde producción**: almacena resultado, número de intentos y error; usa el mismo ID de mensaje en cada reintento y descarta ciclos que se reconfirmaron, pausaron o cerraron. El transporte externo y la prueba de recepción requieren el remitente O03. Un servidor SMTP puede aceptar un mensaje y fallar antes de confirmar la transacción; la idempotencia del registro no demuestra entrega externa exactamente una vez. No se activaron secretos, cron ni remitente.

Antes de desplegar contra una base existente, aplicar y verificar `001-f04-state.sql` seguido de `002-f04-reminders.sql`. Para revertir el esquema, exportar primero el historial de avisos, ejecutar `002-f04-reminders.down.sql` (elimina ese historial) y después `001-f04-state.down.sql` sólo si ya no hay estados F04; esta última aborta ante `pausado`, `vendido` o `rentado`. Tras un aborto de SQL transaccional, emitir `ROLLBACK` antes de otro comando. La reversión del código es volver al SHA anterior. Ninguna migración ni reversión se aplicó a una base real.

El proceso exige una invocación programada después de la integración y la migración. Si se omite una ejecución, el corte de lectura protege la ficha y el siguiente lote pone el estado físico al día; un aviso retrasado sólo se encola hasta el día de reconfirmación. Control decide integración, programación y publicación tras revisar el candidato. O04 continúa en revisión legal.

## Comprobaciones

`npm test` cubre dos cuentas, transición, reintento con revisión obsoleta, cierre, contacto bloqueado, límite horario de Monterrey, D−7 y D+31/D+91, aviso único, fallos/reintentos, reconfirmación concurrente, migración y reversión, y ejemplos del preview. `npm run build` genera el preview portable actualizado. La inspección visual móvil y escritorio del SHA alojado queda a cargo de Control.
