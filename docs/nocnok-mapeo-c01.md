# C01/C02 · Mapeo preliminar NocNok → selección por cuenta

Fuente: [Nocnok, Documentación Sitios Web v1.0.0](https://docs.google.com/document/d/1tU7_4T9I_WulpgPYDAiqoMlkwRZXEKCOe6kFaDlsOso/edit?tab=t.0), compartida por Dirección. Este contrato sirve para implementar y revisar el preview C01; todavía no se cotejó una respuesta de la cuenta Rednorte.

| Necesidad del portal | Campo NocNok | Regla propuesta para el piloto |
| --- | --- | --- |
| Identidad de origen | `code`, `internalCode` | Guardar `code` como referencia externa dentro de la cuenta vinculada. La clave persistente es `(cuenta, proveedor, code, operación)`; `internalCode` es sólo referencia visible si está autorizada. Nunca mezclar cuentas que tengan el mismo código. |
| Venta/renta y precio | `isSale`, `salePrice`, `isRent`, `rentPrice`, `currencyCode` | Una ficha con ambas operaciones produce dos variantes ligadas al mismo origen; cada variante requiere precio numérico positivo y moneda reconocida. No inferir una operación de otra. |
| Ficha | `title`, `description`, `type`, `bedrooms`, `pictureUrls`, amenidades y superficies | Requerir título, tipo y al menos una foto autorizada para la muestra publicable. Si faltan, mostrar **incompleta** y el motivo, sin publicarla. No usar la foto de ejemplo de la demo como sustituto. |
| Nuevo León | `state`, `municipality`, `settlement` | Excluir estados distintos de Nuevo León. Si falta estado o municipio, marcar **incompleta**, no asumir que pertenece a NL. Colonia es dato opcional para el filtro. |
| Ubicación pública | `streetName`, `exteriorNumber`, `interiorNumber`, `showStreet`, `geolocation`, `showGeolocation` | Mostrar calle/número sólo cuando `showStreet` lo permita y O04 autorice ese nivel. Mostrar coordenadas exactas sólo cuando `showGeolocation` lo permita y O04 lo autorice. La selección no revoca estos límites. |
| Estado y actualización | `status`, `statusDate`, `lastUpdatedAt` | La búsqueda documenta sólo fichas publicadas; si llega un `status` explícito distinto de `Published`, no ofrecer nuevos contactos. Usar `lastUpdatedAt` para comparar cambios, sin tomarlo como confirmación de disponibilidad del anunciante. |
| Contacto | No se documenta WhatsApp de la cuenta en el objeto propiedad | El destino sale de la cuenta Neoleoneses verificada en O01, no de texto libre importado. El endpoint de NocNok `contacts/agents` no se invoca hasta decidir con O03 si corresponde devolver leads al CRM y evitar duplicados. |

## Conteos del panel C01

- **Elegible:** variante publicada de NL con identidad, operación, precio, título, tipo y foto autorizada completos; aún requiere selección del anunciante y validaciones de O04 para aparecer públicamente.
- **Incompleta:** falta un campo necesario; el panel señala la causa concreta y no permite seleccionarla.
- **Excluida:** fuera de NL, operación no soportada, estado explícito no publicado o exclusión manual de esa cuenta. La exclusión manual se conserva aunque cambie la fuente.
- **Seleccionada:** subconjunto elegible decidido por esa cuenta; no equivale a publicada ni activa. Separar conteos de inmuebles de conteos de variantes venta/renta para no duplicar una propiedad de doble operación.

## Cambios, bajas y fallos

| Caso de ensayo | Resultado esperado |
| --- | --- |
| Misma importación dos veces | Misma clave persistente y URL del portal; ninguna ficha duplicada. |
| Cambio de precio con mismo `code` | Actualizar sólo la variante de la cuenta y operación correspondiente; conservar URL y selección. |
| Una página falla o el total/paginación no concuerda | Rechazar el lote; conservar último inventario comprobado y avisar. No interpretar faltantes como bajas. |
| Ficha ausente de una lectura completa | Marcar **baja por confirmar** sin borrar datos ni reabrir contactos. Confirmar con el mecanismo que NocNok indique (detalle, nueva lectura completa o estado explícito) antes de retiro definitivo. |
| Baja confirmada | Retirar de catálogo y bloquear nuevos contactos en su URL anterior; conservar la referencia para auditoría y no reasignar la URL a otra cuenta. |
| Cambio o desconexión de cuenta | No mover fichas ni selecciones a otra cuenta. El efecto sobre fichas ya importadas queda pendiente de C05/O04. |

## Pendiente de validar con NocNok y el piloto

La documentación no define una señal de baja, webhook, alcance exacto de la clave por cuenta, cuotas de lectura, derechos de reutilización de fotos ni destinatario de `contacts/agents`. Las reglas de este documento son **propuesta de producto**, no prueba del comportamiento de la API ni autorización de publicación. Ensayar con una muestra real autorizada después de configurar la clave en un entorno privado y resolver O01/O02/O04.
