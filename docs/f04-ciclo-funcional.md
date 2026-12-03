# F04 · Ciclo funcional del anuncio (candidato)

Base: PR #8 F01–F03. Diseño aprobado en PR #11 y tablero #7. Datos de la vista portable son ficticios.

## Recorrido revisable

Abrir `portal/preview.html`, entrar desde **Mi cuenta** con un correo ficticio y el código `12345678`, completar perfil y crear un anuncio. Tras vista previa y publicación, **Mis inmuebles** ofrece Pausar, Confirmar disponibilidad, Vendido/Rentado y Retirar. Pausado permite **Reconfirmar y publicar**. Cerrar o retirar oculta la ficha y bloquea nuevos contactos; la URL no se reasigna. La vista de otra cuenta no muestra estos controles para el anuncio ajeno.

La fecha de confirmación se calcula con el calendario de Monterrey. Renta solicita reconfirmación en D+30 y deja de ser visible en D+31; venta, en D+90 y D+91. Catálogo, ficha, fotos y creación de lead aplican el corte en servidor incluso si todavía no se ha ejecutado un proceso de mantenimiento. El panel del anunciante presenta el estado efectivo **pausado** al vencer. Para republicar se exige de nuevo perfil verificado, datos, precio y foto.

## Servidor y despliegue

La operación `transition` exige sesión, cuenta propietaria, revisión vigente y acción permitida. Las transiciones terminales `vendido`, `rentado` y `retirado` no se reabren en este candidato; una regla futura de reapertura requiere decisión de Dirección. Antes de desplegar contra una base existente, ejecutar la migración `server/migrations/001-f04-state.sql` y verificar el resultado. No se aplicó a ninguna base real.

El aviso siete días antes y la pausa física de la fila en la base necesitan canal de notificación y tarea programada. Este candidato impide exposición y contactos en D+31/D+91 por lectura, pero no envía avisos ni registra un evento automático de pausa. Tampoco crea conversaciones reales, cambia el portal comercial o resuelve O03/O04. Control decide integración, migración y publicación tras revisar el candidato.

## Comprobaciones

`npm test` cubre dos cuentas, transición, reintento con revisión obsoleta, cierre, contacto bloqueado, vencimiento y migración de una fila previa. `npm run build` genera el preview portable actualizado. La inspección visual móvil y escritorio del SHA queda pendiente de revisión alojada.
