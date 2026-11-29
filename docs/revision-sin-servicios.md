# Revisión del frontend con Roque y Rigo

Abrir `portal/preview.html` directamente en el navegador. El archivo contiene estilos, lógica, fotos del piloto y catálogo municipal. No requiere servidor, instalación, conexión a internet, remitente ni base de datos. La portada de la rama enlaza con esta vista.

Usar datos ficticios. El registro acepta un correo de prueba y muestra el código simulado 12345678. En «Mi cuenta», guardar el perfil, crear un borrador y publicar con una foto. Abrir la ficha y probar «Ver teléfono» y «Enviar WhatsApp». El aviso muestra a qué correo llegaría la consulta y el texto que enviaría el visitante. Volver a «Mi cuenta» para revisar las consultas de los anuncios propios y retirar la publicación. La ficha inicial de El Barrial es una referencia editorial con contacto de demostración. Los cambios se guardan sólo en el almacenamiento local del navegador que abre el archivo.

Para desarrollo, la interfaz compartida vive en portal/index.html y portal/app.js. El adaptador de simulación vive en preview/model.js. Después de modificar la interfaz, ejecutar `node scripts/review.js` para regenerar el HTML portable. El PR #2 conserva el prototipo de integración para cuando los desarrolladores trabajen en los servicios. La demostración local no autentica usuarios reales, no entrega correos ni envía mensajes a WhatsApp.
