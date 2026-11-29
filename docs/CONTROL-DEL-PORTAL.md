# Neoleoneses Inmuebles · Control del proyecto

Corte del 29 de noviembre de 2026. Este documento concentra acuerdos, avances y pendientes de Neoleoneses Inmuebles. Al cerrar cada bloque se actualiza el mismo archivo.

**Próxima entrega propuesta:** validar con Roque y Rigo, desde celular, el recorrido completo de dos anunciantes en el preview. El desarrollo actual se concentra en el frontend. La instalación de base de datos, el correo saliente y las conexiones reales con proveedores quedan para el equipo técnico.

## Acuerdos de producto

- El portal opera en la web y cubre Nuevo León. Instagram de Neoleoneses le da difusión. La búsqueda, la ficha y el inicio del contacto ocurren en la web.
- Asesores independientes e inmobiliarias podrán publicar gratis, manualmente o mediante un CRM autorizado. Ambas vías alimentan el mismo catálogo.
- Cada anuncio pertenece a una cuenta. Para ver el teléfono o abrir WhatsApp, el visitante proporciona nombre y celular, correo opcional y autorización de contacto. Puede hacerlo sin crear una cuenta.
- El anunciante recibe en el correo de su cuenta los datos del interesado y la referencia del inmueble. En WhatsApp, el visitante decide si envía el mensaje precargado al número de la cuenta anunciante. La atribución editorial de Rednorte no cambia el destinatario.
- Conservar la portada, mapa azul, modo satelital y recorrido de Rigo. Priorizar rapidez, claridad y utilidad en celular. Identificar datos de muestra y precisión de la ubicación.
- «Insights de Neoleoneses, por Rednorte» aporta reportes y noticias locales. La monetización prevista incluye destacados y publicidad general. El patrocinio editorial queda como propuesta.

## Punto de partida

| Entrega | Estado comprobado al corte | Evidencia |
|---|---|---|
| Experiencia original de Rigo | La rama principal conserva el prototipo de mapa, filtros, recorrido y anuncios simulados. | [Versión principal revisada](https://github.com/rgarzaneoleoneses/neoleoneses-inmuebles/tree/0c05e44) |
| Ficha piloto | El Barrial sirvió para probar el acceso directo a una ficha. | [PR 1](https://github.com/rgarzaneoleoneses/neoleoneses-inmuebles/pull/1) |
| Cuenta y publicación | Existe código de cuentas, avisos, publicación y retiro. El preview permite probar el flujo con datos locales y ver el aviso simulado. La verificación real del número y la entrega de correo siguen pendientes. | [PR 2](https://github.com/rgarzaneoleoneses/neoleoneses-inmuebles/pull/2) · [PR 3](https://github.com/rgarzaneoleoneses/neoleoneses-inmuebles/pull/3) |
| Catálogo y portada unificados | El preview reúne filtros, comparación, seis fichas de muestra de NocNok y altas manuales. Se probó en móvil y escritorio que publicar, cambiar precio y retirar se refleja en portada, mapa y recorrido. Los pines agrupan por municipio. | [PR 4](https://github.com/rgarzaneoleoneses/neoleoneses-inmuebles/pull/4) · [PR 5](https://github.com/rgarzaneoleoneses/neoleoneses-inmuebles/pull/5) |
| Rendimiento | Se midieron 0.16–0.17 s hasta ver la ficha al abrir el archivo local. Falta una medición comparable en Vercel para evaluar los 8.3 s reportados. | [Pruebas automáticas del PR 5](https://github.com/rgarzaneoleoneses/neoleoneses-inmuebles/actions/runs/46311952462) |

La muestra de NocNok es una fotografía del inventario al corte. El preview guarda los cambios en ese navegador. La sincronización periódica, el acceso entre dispositivos y la entrega de contactos reales se validan en etapas posteriores.

## Pendientes y pruebas de cierre

Una casilla abierta indica que falta cumplir la prueba completa en el entorno indicado. **Preview** significa que ya hay una implementación para revisar. **Pendiente** significa trabajo por iniciar o completar. **Por confirmar** requiere una decisión de producto o respuesta de un proveedor. Registrar el responsable cuando acepte la tarea.

### 1. Cerrar el frontend con Roque y Rigo

- [ ] **F01 · Preview · Cuenta y primer inmueble.** Desde celular, dos cuentas ficticias, una de asesor y otra de inmobiliaria, completan perfil, crean borrador, cargan y ordenan fotos, previsualizan y publican gratis. Comprobar que cada una administra sólo sus anuncios y consultas. Completar los pasos que falten en la interfaz.
- [ ] **F02 · Preview · Ficha y contacto.** Desde cada ficha probar «Ver teléfono» y «Enviar WhatsApp». Exigir nombre y celular, aceptar correo vacío y mostrar la autorización. Verificar destinatario, nombre, teléfono, correo opcional y referencia en el aviso simulado. Revisar que el mensaje precargado identifica la propiedad y que el visitante conserva el control del envío.
- [ ] **F03 · Preview · Búsqueda y vigencia.** Revisar venta/renta, municipio, colonia, tipo, rango de precio, recámaras, comparación y búsqueda sin resultados. Verificar acceso directo, fotos y navegación de regreso. Al editar, la URL se conserva. Al retirar, el anuncio desaparece y su URL anterior deja de aceptar contactos.
- [ ] **F04 · Pendiente · Ciclo del anuncio.** Completar y validar borrador, publicado, pausado, vendido/rentado y retirado. Acordar cuándo pedir reconfirmación y cuándo caduca un anuncio manual.
- [ ] **F05 · Pendiente · Velocidad en Vercel.** Probar una URL de preview en móvil, con caché vacía y perfil de red documentado. Medir tiempo hasta ver precio, foto y contacto. Repetir con el mapa lento o caído. Registrar versión, tiempos y meta acordada.

### 2. Preparar operación real con los desarrolladores

- [ ] **O01 · Pendiente · Identidad y persistencia.** Habilitar registro, recuperación, verificación de correo y control del WhatsApp. Comprobar acceso desde otro dispositivo, aislamiento entre cuentas y nueva verificación al cambiar el número.
- [ ] **O02 · Pendiente · Inventario.** Persistir identificador y URL permanentes, cuenta responsable, fuente, referencia externa, estado, fotos y última actualización. Mantener precio, disponibilidad y datos públicos consistentes en todas las vistas.
- [ ] **O03 · Pendiente · Entrega de leads.** Configurar remitente y probar recepción en la bandeja correcta de dos cuentas. Registrar una sola solicitud ante doble clic. Documentar fallos, reintentos y qué ve el anunciante. Probar el enlace a WhatsApp en un teléfono de prueba.
- [ ] **O04 · Por confirmar · Privacidad y permisos.** Acordar aviso, autorización de contacto, acceso y plazo de conservación. Publicar sólo datos comerciales y ubicación autorizada. Excluir notas privadas, datos del propietario y direcciones reservadas. Validar derechos de publicación y fotos.
- [ ] **O05 · Pendiente · Soporte y moderación.** Definir responsable y canal. Habilitar reporte de ficha, consulta de cuenta/anuncio, revisión de duplicados o fraude y suspensión. Ante dos anunciantes de la misma propiedad, conservar titulares y leads por separado.
- [ ] **O06 · Pendiente · Apertura al público.** Revisar inventario vigente, soporte, contacto y rendimiento. Mantener previews fuera del índice. Habilitar indexación de fichas y páginas públicas listas, tras aprobación de lanzamiento.

### 3. Inventario por CRM

- [ ] **C01 · Pendiente · «Conectar mi CRM».** Junto a la publicación manual, mostrar proveedor, cuenta vinculada, número de propiedades elegibles en NL, incompletas, excluidas y WhatsApp de destino. Diseñar estados de conexión, última sincronización, errores y desconexión.
- [ ] **C02 · Por confirmar · NocNok con Rednorte.** Confirmar permisos, mecanismo de vinculación, selección y bajas. Probar con inventario autorizado una alta, cambio de precio y retiro. Repetir una importación sin duplicar. Confirmar por separado el mecanismo para otras inmobiliarias.
- [ ] **C03 · Por confirmar · EasyBroker.** Validar vía de partner para portales, vinculación, altas/bajas, devolución del estado de publicación, registro de contactos y aprobación. Resolver por escrito cómo informar una solicitud cuando el visitante abre WhatsApp. [Documentación de EasyBroker](https://dev.easybroker.com/docs/introducci%C3%B3n)
- [ ] **C04 · Por confirmar · Tokko Broker.** Confirmar alta del portal, URL por anuncio, responsable de soporte, importación inicial, cambios, eliminaciones y devolución de contactos al CRM. Acordar el tratamiento de WhatsApp. [Documentación de Tokko](https://developers.tokkobroker.com/docs/property)
- [ ] **C05 · Pendiente · Sincronización por cuenta.** Guardar credenciales cifradas en servidor y permitir revocación. Respetar la fuente de precio, fotos y disponibilidad, el ocultamiento manual y el WhatsApp de la cuenta. Una baja confirmada retira y desactiva el contacto. Una respuesta fallida o parcial conserva el último inventario comprobado y genera un aviso. Probar reintentos, historial, caducidad y desconexión con dos cuentas aisladas.
- [ ] **C06 · Pendiente · Piloto externo.** Una inmobiliaria ajena a Rednorte debe poder incorporarse, comprobar anuncios y contactos, solicitar soporte y desconectarse sin afectar a otra cuenta.

### 4. Editorial, medición y monetización

- [ ] **E01 · Pendiente · Insights por Rednorte.** Publicar un primer reporte o noticia de vivienda en NL, con autoría, fuentes, fecha y enlace al catálogo ya filtrado. Acordar con Rigo quién edita y aprueba. Preparar la difusión en Instagram y medir visitas al portal.
- [ ] **E02 · Pendiente · Medición.** Registrar vista de ficha, solicitud de contacto, revelación de teléfono y clic a WhatsApp como eventos distintos. Sólo contar una conversación recibida si existe confirmación. Revisar métricas por canal, anunciante y propiedad.
- [ ] **M01 · Pendiente · Propiedad destacada.** Definir espacios, precio y vigencia. Etiquetar la promoción, respetar los filtros y detenerla al vencer o retirarse el inmueble. Reportar impresiones, aperturas y clics.
- [ ] **M02 · Pendiente · Publicidad general.** Definir espacios en portada, municipios y editorial, fechas y tarifas. Comprobar identificación del anuncio, activación, vencimiento e informe por campaña.
- [ ] **M03 · Por confirmar · Patrocinio editorial y operación comercial.** Acordar si se ofrecerán especiales patrocinados y cómo se identificarán. Definir entre Roque y Rigo responsabilidades comerciales, facturación y reparto antes de vender. Separar lecturas y clics al patrocinador de los leads de propiedades.

## Cómo mantener este control

Al tomar una tarea, anotar responsable y estado junto a su clave. Al completar su prueba, marcar la casilla y agregar fecha, entorno y enlace al PR, medición o validación. Si depende de un tercero, registrar la pregunta pendiente y quién le dará seguimiento. Una prueba en preview cierra únicamente el alcance de preview.

| Fecha | Movimiento | Próximo punto de control |
|---|---|---|
| 2026-11-29 | Se concilió la auditoría inicial con los PR 1–5. El inventario unificado está probado en preview. | F01–F03 con Roque y Rigo, y medición F05 en Vercel. |
