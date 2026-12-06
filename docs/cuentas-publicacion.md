# Cuenta de anunciante y publicación manual

En la portada, «Publicar inmueble» abre la cuenta. El correo identificado mediante código de un solo uso recibe los avisos de sus propios anuncios. «Anuncios reales» lleva al catálogo independiente de las fichas de demostración. La confirmación del número en este piloto es manual. Después de confirmar que la persona controla ese WhatsApp, el operador ejecuta `node scripts/verify-phone.js CORREO NUMERO_INTERNACIONAL` en un entorno privado configurado. Un cambio de número regresa los anuncios activos a borrador.

La ficha de El Barrial del primer PR sigue como referencia estática sin acceso al teléfono. Las propiedades que reciben leads se crean dentro de una cuenta y usan una URL estable `/portal/?id=UUID`.

## Configuración para un entorno de prueba alojado

1. Preparar PostgreSQL exclusivo del portal. Aplicar `server/schema.sql` sobre la base correspondiente. La cuenta que utiliza la aplicación requiere acceso a las tablas; el esquema se instala por separado.
2. En el entorno del alojamiento configurar `DATABASE_URL`, `SMTP_URL` (SMTP con TLS), `MAIL_FROM` (remitente autorizado), `AUTH_SECRET` y `CRON_SECRET`. No incluir valores en Git. El sitio y la función comparten origen. Conservar HTTPS y los límites de envío del servicio.
3. Compilar con `npm ci && npm test && npm run build`. El directorio público es `dist`. Vercel sirve la función `api/portal.js` por separado.
4. Abrir dos cuentas de prueba, confirmar los dos teléfonos y probar aislamiento, publicación, retiro, canales y entrega con el remitente del entorno. Acordar el aviso de privacidad, plazo de conservación de contactos y responsable de verificar números antes de abrir el registro al público.

El formulario exige nombre y celular para ambos canales. El correo del visitante es opcional. Se guarda una solicitud y el destinatario antes de intentar SMTP. El programador reintenta avisos pendientes diariamente. Fallos ambiguos tras la aceptación por el servidor de correo pueden originar reenvío con el mismo Message-ID. La apertura de WhatsApp deja el envío del mensaje a cargo del visitante. La recepción en bandeja y la conversación real se validan por separado.
