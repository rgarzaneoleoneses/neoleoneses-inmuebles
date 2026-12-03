# C02 · Entorno de lectura NocNok

Fuente del contrato: [Nocnok, Documentación Sitios Web v1.0.0](https://docs.google.com/document/d/1tU7_4T9I_WulpgPYDAiqoMlkwRZXEKCOe6kFaDlsOso/edit?tab=t.0). Dirección autorizó un piloto limitado con inventario de Rednorte en #7.

El mapeo y los casos de selección, cambios y bajas para el preview C01 se documentan en [nocnok-mapeo-c01.md](nocnok-mapeo-c01.md).

## Estado de este candidato

`server/nocnok-client.mjs` sólo implementa lectura de páginas publicadas y detalle por código. `scripts/nocnok-preflight.mjs` comprueba una sola página de diez resultados sin imprimir códigos, títulos, fotos, domicilios ni contactos. No hay ruta HTTP pública, sincronización, escritura, llamada al endpoint de contactos ni despliegue productivo de la integración. Este módulo tampoco se importa desde el navegador.

## Configuración posterior en el servidor

1. Usar un entorno de prueba del proyecto Vercel y configurar `NOCNOK_API_KEY` como variable **sensitive** con destino `preview` y, si es posible, limitada a la rama del ensayo. La clave se obtiene en Configuraciones de la cuenta NocNok; sólo Dirección la configura directamente en el gestor de secretos. No pegarla en el repositorio, chat, issue, CI, capturas, URL o cliente.
2. Ejecutar `node --test tests/nocnok-client.test.mjs` sin credencial. Para el primer ensayo real, ejecutar `node scripts/nocnok-preflight.mjs --live` sólo en un proceso servidor autorizado que reciba esa variable. El comando hace una solicitud de lectura y devuelve sólo conteo y nombres de campos presentes.
3. Antes de habilitar importación/publicación, verificar que la clave corresponde exclusivamente al inventario autorizado de Rednorte, que los códigos y `lastUpdatedAt` son estables, cómo se distinguen baja y fallo temporal, límites de uso, permiso de fotos, campos de WhatsApp y reglas de visibilidad (`showStreet`, `showGeolocation`). Conservar último inventario comprobado ante falla o página parcial. O01/O02/O04 y C05 siguen siendo dependencias.

## Error y reversión

Una respuesta HTTP fallida, JSON inválido o página sin `items` y `totalItems` termina el ensayo sin modificar datos. El módulo no mantiene estado. Revertir este candidato consiste en no fusionar el PR o retirar estos archivos; no requiere migración ni revocación de claves, porque todavía no se configuró ninguna.
